// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import {CollateralVault} from "../src/CollateralVault.sol";
import {CollateralState} from "../src/ProtocolTypes.sol";
import {CreditLiquidityVault} from "../src/CreditLiquidityVault.sol";
import {CreditManagerCore} from "../src/CreditManagerCore.sol";
import {TestnetCreditFactory} from "../src/TestnetCreditFactory.sol";
import {TestnetCreditManager} from "../src/TestnetCreditManager.sol";
import {CollateralAttestationVerifier} from "../src/demo/CollateralAttestationVerifier.sol";
import {DemoAdapter} from "../src/demo/DemoAdapter.sol";
import {DemoMarket} from "../src/demo/DemoMarket.sol";
import {DemoOracle} from "../src/demo/DemoOracle.sol";
import {DemoToken} from "../src/demo/DemoToken.sol";

interface Stage6Vm {
    function addr(uint256) external returns (address);
    function sign(uint256, bytes32) external returns (uint8, bytes32, bytes32);
    function prank(address) external;
    function deal(address, uint256) external;
    function warp(uint256) external;
    function chainId(uint256) external;
    function getNonce(address) external view returns (uint64);
    function computeCreateAddress(address, uint256) external pure returns (address);
    function expectRevert() external;
}

/// @dev Faithful local execution of all 16 proposed calls using the reviewed implementations.
/// It uses deterministic local identities and synthetic finalized evidence; it is not live-network proof.
contract Stage6SetupSequenceTest {
    event Stage6Step(uint256 indexed order, string label, bool ok);

    Stage6Vm private constant vm = Stage6Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    uint256 private constant ROOT_KEY = 0xB0B;
    uint256 private constant BORROWER_KEY = 0xC0FFEE;
    uint256 private constant LENDER_KEY = 0xA11CE;
    uint256 private constant COLLATERAL_WEI = 1_000_000_000_000_000;
    uint256 private constant C_MOCK_PRINCIPAL = 200_000_000;
    uint256 private constant PAYOFF = 200_027_398;

    address private root;
    address private borrower;
    address private lender;
    address[4] private attestors;
    DemoToken private token;
    DemoOracle private oracle;
    DemoMarket private market;
    DemoAdapter private adapter;
    CollateralAttestationVerifier private verifier;
    TestnetCreditManager private manager;
    CreditLiquidityVault private vault;
    CollateralVault private collateral;
    CreditManagerCore.Terms private terms;

    function setUp() public {
        root = vm.addr(ROOT_KEY);
        borrower = vm.addr(BORROWER_KEY);
        lender = vm.addr(LENDER_KEY);
        for (uint256 i; i < 4; i++) attestors[i] = vm.addr(0x1100 + i);

        vm.warp(1_800_000_000);
        vm.chainId(1301);
        collateral = new CollateralVault(root);

        vm.chainId(84532);
        token = new DemoToken(root);
        oracle = new DemoOracle(root);
        market = new DemoMarket(address(token), root);

        address factoryAddress = vm.computeCreateAddress(address(this), vm.getNonce(address(this)) + 2);
        address predictedManager = vm.computeCreateAddress(factoryAddress, 1);
        address predictedVault = vm.computeCreateAddress(factoryAddress, 2);
        verifier = new CollateralAttestationVerifier(
            address(collateral), predictedManager, root, root, attestors
        );
        adapter = new DemoAdapter(address(token), address(market), predictedManager);
        TestnetCreditFactory factory = new TestnetCreditFactory(address(token), address(verifier), address(oracle), address(adapter));
        require(address(factory) == factoryAddress, "factory prediction");
        manager = TestnetCreditManager(factory.manager());
        vault = CreditLiquidityVault(factory.vault());
        require(address(manager) == predictedManager && address(vault) == predictedVault, "nested prediction");

        uint64 consent = uint64(block.timestamp + 21_600);
        uint64 draw = uint64(block.timestamp + 86_400);
        terms = CreditManagerCore.Terms(
            borrower,
            lender,
            address(collateral),
            1301,
            bytes32(0),
            COLLATERAL_WEI,
            address(market),
            borrower,
            bytes32(uint256(1)),
            300_000_000,
            200_000_000,
            1_100_000_000_000_000_000,
            1,
            2,
            consent,
            draw,
            uint64(uint256(draw) + 31_536_000),
            86_400,
            5_000
        );
    }

    function testStage6FullSetupSequence() public {
        vm.deal(root, 2 ether);

        _native(1, lender, 160_000_000_000_000);
        _native(2, borrower, 50_000_000_000_000);
        vm.chainId(1301);
        _native(3, borrower, 1_050_000_000_000_000);
        vm.chainId(84532);

        vm.prank(root);
        token.mint(lender, 1_000_000_000);
        _step(4, "MINT_LENDER", token.balanceOf(lender) == 1_000_000_000);
        vm.prank(root);
        token.mint(borrower, PAYOFF);
        _step(5, "MINT_BORROWER", token.balanceOf(borrower) == PAYOFF);

        vm.prank(lender);
        token.approve(address(vault), 1_000_000_000);
        _step(6, "LENDER_APPROVE", token.allowance(lender, address(vault)) == 1_000_000_000);
        vm.prank(lender);
        vault.deposit(1_000_000_000);
        _step(7, "LIQUIDITY_DEPOSIT", vault.free(lender) == 1_000_000_000 && token.balanceOf(address(vault)) == 1_000_000_000);

        bytes32 id = manager.agreementId(terms);
        bytes32 lot = collateral.positionId(id);
        terms.lotId = lot;
        bytes memory borrowerSignature = _sign(BORROWER_KEY, manager.digest(terms));
        bytes memory lenderSignature = _sign(LENDER_KEY, manager.digest(terms));
        vm.prank(lender);
        bytes32 registered = manager.register(terms, borrowerSignature, lenderSignature);
        (CreditManagerCore.Terms memory stored, CreditManagerCore.State stateBeforeActivation,) = manager.agreement(registered);
        require(registered == id && stored.lotId == lot, "register derivation");
        require(stateBeforeActivation == CreditManagerCore.State.Draft, "register state");
        require(manager.usedBorrowerNonce(borrower, 1) && manager.usedLenderNonce(lender, 2), "independent nonces");
        require(vault.totalReserved() == 0, "commitment must not reserve at setCommitment");
        _step(8, "REGISTER", true);

        vm.prank(lender);
        vault.setCommitment(registered, 300_000_000);
        require(vault.commitments(lender, registered) == 300_000_000 && vault.totalReserved() == 0, "consent only");
        _step(9, "SET_COMMITMENT_NO_RESERVATION", true);

        vm.chainId(1301);
        vm.prank(root);
        collateral.bind(registered, borrower, COLLATERAL_WEI);
        require(collateral.borrowers(registered) == borrower && collateral.lockAmounts(registered) == COLLATERAL_WEI, "bind");
        _step(10, "UNICHAIN_BIND", true);
        vm.prank(borrower);
        bytes32 lockedLot = collateral.lock{value: COLLATERAL_WEI}(registered);
        require(lockedLot == lot && collateral.totalLocked() == COLLATERAL_WEI, "permanent lock");
        _step(11, "UNICHAIN_LOCK_PERMANENT", true);
        vm.chainId(84532);

        CollateralAttestationVerifier.CollateralLockAttestationV1 memory a = CollateralAttestationVerifier.CollateralLockAttestationV1({
            sourceChainId: 1301,
            sourceVault: address(collateral),
            destinationChainId: 84532,
            destinationVerifier: address(verifier),
            destinationManager: address(manager),
            sourceBlockNumber: 1000,
            sourceBlockHash: bytes32(uint256(0x22)),
            sourceTxHash: bytes32(uint256(0x33)),
            sourceLogIndex: 7,
            agreementId: registered,
            lotId: lot,
            borrower: borrower,
            collateralAmount: COLLATERAL_WEI,
            termsHash: manager.termsHash(stored),
            signerEpoch: verifier.signerEpoch(),
            policyVersion: verifier.policyVersion(),
            expiresAt: uint64(block.timestamp + 1_800)
        });
        bytes[] memory signatures = new bytes[](3);
        for (uint256 i; i < 3; i++) signatures[i] = _sign(0x1100 + i, verifier.digest(a));
        vm.prank(root);
        verifier.acceptLock(a, signatures);
        require(verifier.verify(registered, lot, borrower, COLLATERAL_WEI), "evidence before activation");
        _step(12, "FINALIZED_EVIDENCE_ACCEPTED", true);

        vm.prank(root);
        oracle.update(1_000_000_000_000);
        (uint256 valuation, uint256 updatedAt) = oracle.valueUSDC(COLLATERAL_WEI);
        require(valuation == 1_000_000_000 && updatedAt == block.timestamp, "fresh oracle");
        _step(13, "ORACLE_FRESH_BEFORE_ACTIVATION", true);

        vm.prank(root);
        manager.activate(registered);
        (, CreditManagerCore.State stateAfterActivation, bytes32 reservationId) = manager.agreement(registered);
        require(stateAfterActivation == CreditManagerCore.State.Active, "active state");
        require(vault.totalReserved() == 300_000_000 && vault.reserved(lender) == 300_000_000, "reservation at activation");
        (address reservationLender, bytes32 reservationAgreement, uint256 reservedAmount,) = vault.reservations(reservationId);
        require(reservationLender == lender && reservationAgreement == registered && reservedAmount == 300_000_000, "reservation binding");
        _step(14, "ACTIVATE_RESERVES_300_CMOCK", true);

        vm.prank(root);
        market.setPosition(borrower, 800_000_000, 1_000_000_000);
        require(!market.isDistressed(borrower), "healthy precheck");
        _step(15, "MARKET_HEALTHY_PRECHECK", true);

        vm.prank(root);
        market.setPosition(borrower, 800_000_000, 840_000_000);
        require(market.isDistressed(borrower) && market.health(borrower) == 1_050_000_000_000_000_000, "final distressed fixture");
        require(manager.lifetimePrincipalCreated() == 0, "zero principal creation");
        require(collateral.totalLocked() == COLLATERAL_WEI && collateral.totalReleased() == 0, "collateral remains locked");
        _step(16, "FINAL_DISTRESSED_BOUNDARY", true);
    }

    function testRecoveryClosesOriginalAndRevokesCommitment() public {
        (bytes32 originalId,, bytes32 originalLot,) = _prepareRecoveryAgreements();
        (, CreditManagerCore.State state,) = manager.agreement(originalId);
        assert(state == CreditManagerCore.State.Closed);
        assert(vault.commitments(lender, originalId) == 0);
        assert(vault.free(lender) == 1_000_000_000);
        assert(vault.totalReserved() == 0);
        assert(_positionState(originalLot) == CollateralState.Locked);
        assert(collateral.totalLocked() == COLLATERAL_WEI);
    }

    function testRecoveryUsesFreshNoncesAndIndependentDerivedLot() public {
        (bytes32 originalId, bytes32 replacementId, bytes32 originalLot, bytes32 replacementLot) =
            _prepareRecoveryAgreements();
        (CreditManagerCore.Terms memory stored, CreditManagerCore.State state,) = manager.agreement(replacementId);
        assert(originalId != replacementId);
        assert(originalLot != replacementLot);
        assert(state == CreditManagerCore.State.Draft);
        assert(stored.borrowerNonce == 3 && stored.lenderNonce == 4);
        assert(stored.consentDeadline >= block.timestamp);
        assert(stored.drawDeadline > block.timestamp);
        assert(stored.maturity > stored.drawDeadline);
        assert(uint256(stored.maturity) - stored.drawDeadline <= manager.MAX_TERM());
        assert(stored.cap == 300_000_000 && stored.autonomousRepayment == 200_000_000);
        assert(stored.collateralAmount == COLLATERAL_WEI);
        assert(manager.usedBorrowerNonce(borrower, 3));
        assert(manager.usedLenderNonce(lender, 4));
        assert(collateral.positionId(replacementId) == replacementLot);
    }

    function testRecoveryRequiresAcceptedEvidenceBeforeActivation() public {
        (bytes32 originalId, bytes32 replacementId,, bytes32 replacementLot) = _prepareRecoveryAgreements();
        _lockReplacement(replacementId);
        vm.chainId(84532);
        vm.expectRevert();
        manager.activate(replacementId);
        _acceptReplacementEvidence(replacementId, replacementLot);
        vm.prank(root);
        oracle.update(1_000_000_000_000);
        assert(vault.manager() == address(manager));
        assert(address(manager.vault()) == address(vault));
        vm.prank(root);
        manager.activate(replacementId);
        (, CreditManagerCore.State originalState,) = manager.agreement(originalId);
        (, CreditManagerCore.State replacementState,) = manager.agreement(replacementId);
        assert(originalState == CreditManagerCore.State.Closed);
        assert(replacementState == CreditManagerCore.State.Active);
        assert(verifier.verify(replacementId, replacementLot, borrower, COLLATERAL_WEI));
    }

    function testRecoveryFullHealthyAndDistressedSimulation() public {
        (bytes32 originalId, bytes32 replacementId, bytes32 originalLot, bytes32 replacementLot) =
            _prepareRecoveryAgreements();
        _lockReplacement(replacementId);
        vm.chainId(84532);
        _acceptReplacementEvidence(replacementId, replacementLot);
        vm.prank(root);
        oracle.update(1_000_000_000_000);
        assert(vault.manager() == address(manager));
        assert(address(manager.vault()) == address(vault));
        vm.prank(root);
        manager.activate(replacementId);
        vm.prank(root);
        market.setPosition(borrower, 800_000_000, 1_000_000_000);
        assert(!market.isDistressed(borrower));
        vm.prank(root);
        market.setPosition(borrower, 800_000_000, 840_000_000);

        (, CreditManagerCore.State originalState,) = manager.agreement(originalId);
        (, CreditManagerCore.State replacementState, bytes32 reservationId) = manager.agreement(replacementId);
        (address reservationLender, bytes32 reservationAgreement, uint256 reservedAmount,) =
            vault.reservations(reservationId);
        assert(originalState == CreditManagerCore.State.Closed);
        assert(replacementState == CreditManagerCore.State.Active);
        assert(_positionState(originalLot) == CollateralState.Locked);
        assert(_positionState(replacementLot) == CollateralState.Locked);
        assert(collateral.totalLocked() == 2 * COLLATERAL_WEI);
        assert(collateral.totalReleased() == 0);
        assert(vault.free(lender) == 700_000_000);
        assert(vault.reserved(lender) == 300_000_000);
        assert(vault.totalReserved() == 300_000_000);
        assert(reservationLender == lender && reservationAgreement == replacementId);
        assert(reservedAmount == 300_000_000);
        assert(market.debt(borrower) == 800_000_000);
        assert(market.health(borrower) == 1_050_000_000_000_000_000);
        assert(market.isDistressed(borrower));
        assert(token.balanceOf(borrower) == PAYOFF);
        assert(manager.lifetimePrincipalCreated() == 0);
        assert(manager.DEMO_LIFETIME_LIMIT() == 300_000_000);
    }

    function _prepareRecoveryAgreements()
        private
        returns (bytes32 originalId, bytes32 replacementId, bytes32 originalLot, bytes32 replacementLot)
    {
        vm.deal(root, 2 ether);
        vm.prank(root);
        token.mint(lender, 1_000_000_000);
        vm.prank(root);
        token.mint(borrower, PAYOFF);
        vm.prank(lender);
        token.approve(address(vault), 1_000_000_000);
        vm.prank(lender);
        vault.deposit(1_000_000_000);

        CreditManagerCore.Terms memory originalTerms = terms;
        originalId = manager.agreementId(originalTerms);
        originalLot = collateral.positionId(originalId);
        originalTerms.lotId = originalLot;
        _registerTerms(originalTerms, originalId);
        vm.prank(lender);
        vault.setCommitment(originalId, 300_000_000);

        vm.chainId(1301);
        vm.prank(root);
        collateral.bind(originalId, borrower, COLLATERAL_WEI);
        vm.deal(borrower, COLLATERAL_WEI);
        vm.prank(borrower);
        collateral.lock{value: COLLATERAL_WEI}(originalId);
        vm.chainId(84532);

        vm.warp(originalTerms.drawDeadline);
        vm.prank(root);
        manager.expireUnused(originalId);
        vm.prank(lender);
        vault.setCommitment(originalId, 0);

        CreditManagerCore.Terms memory replacementTerms = originalTerms;
        replacementTerms.borrowerNonce = 3;
        replacementTerms.lenderNonce = 4;
        replacementTerms.consentDeadline = uint64(block.timestamp + 21_600);
        replacementTerms.drawDeadline = uint64(block.timestamp + 604_800);
        replacementTerms.maturity = uint64(uint256(replacementTerms.drawDeadline) + 31_536_000);
        replacementTerms.lotId = bytes32(0);
        replacementId = manager.agreementId(replacementTerms);
        replacementLot = collateral.positionId(replacementId);
        replacementTerms.lotId = replacementLot;
        assert(!manager.usedBorrowerNonce(borrower, 3));
        assert(!manager.usedLenderNonce(lender, 4));
        _registerTerms(replacementTerms, replacementId);
        vm.prank(lender);
        vault.setCommitment(replacementId, 300_000_000);
    }

    function _registerTerms(CreditManagerCore.Terms memory agreementTerms, bytes32 expectedId) private {
        bytes32 digest = manager.digest(agreementTerms);
        bytes memory borrowerSignature = _sign(BORROWER_KEY, digest);
        bytes memory lenderSignature = _sign(LENDER_KEY, digest);
        vm.prank(lender);
        assert(manager.register(agreementTerms, borrowerSignature, lenderSignature) == expectedId);
    }

    function _lockReplacement(bytes32 agreementId) private {
        vm.chainId(1301);
        vm.prank(root);
        collateral.bind(agreementId, borrower, COLLATERAL_WEI);
        vm.deal(borrower, COLLATERAL_WEI);
        vm.prank(borrower);
        collateral.lock{value: COLLATERAL_WEI}(agreementId);
    }

    function _acceptReplacementEvidence(bytes32 agreementId, bytes32 lotId) private {
        (CreditManagerCore.Terms memory stored,,) = manager.agreement(agreementId);
        CollateralAttestationVerifier.CollateralLockAttestationV1 memory a =
            CollateralAttestationVerifier.CollateralLockAttestationV1({
                sourceChainId: 1301,
                sourceVault: address(collateral),
                destinationChainId: 84532,
                destinationVerifier: address(verifier),
                destinationManager: address(manager),
                sourceBlockNumber: 2000,
                sourceBlockHash: bytes32(uint256(0x44)),
                sourceTxHash: bytes32(uint256(0x55)),
                sourceLogIndex: 9,
                agreementId: agreementId,
                lotId: lotId,
                borrower: borrower,
                collateralAmount: COLLATERAL_WEI,
                termsHash: manager.termsHash(stored),
                signerEpoch: verifier.signerEpoch(),
                policyVersion: verifier.policyVersion(),
                expiresAt: uint64(block.timestamp + 1_800)
            });
        bytes[] memory signatures = new bytes[](3);
        for (uint256 i; i < 3; i++) signatures[i] = _sign(0x1100 + i, verifier.digest(a));
        vm.prank(root);
        verifier.acceptLock(a, signatures);
    }

    function _positionState(bytes32 lotId) private view returns (CollateralState state) {
        (,,,state) = collateral.positions(lotId);
    }

    function _native(uint256 order, address to, uint256 value) private {
        vm.prank(root);
        (bool ok,) = to.call{value: value}("");
        require(ok, "native funding");
        _step(order, "NATIVE_FUNDING", to.balance >= value);
    }

    function _step(uint256 order, string memory label, bool ok) private {
        require(ok, label);
        emit Stage6Step(order, label, true);
    }

    function _sign(uint256 key, bytes32 digest) private returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, digest);
        return abi.encodePacked(r, s, v);
    }
}
