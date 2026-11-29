// Verified public deployments from docs/M4_PUBLIC_DEPLOYMENT_HANDOFF.md, 2026-11-28.
export const financial = {
  base: {
    rpc: 'https://base-sepolia-rpc.publicnode.com',
    token: '0xC8013185D548990956B9b0CF4bee55C3BE3DF3e9',
    oracle: '0xeBC6B76b9cA1dA2934D89e43bd72Ef0ba9258680',
    market: '0x2e1DF1C633972B4C8e2d9148484f592A5b48e244',
    manager: '0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81',
    vault: '0x87B3E5Ca30C3CCdD6182539Ffff004dbA47F3865',
    deploymentBlock: 64809957n,
    registry: '0xDdAc9a747Cbd7108709Ca23445d3aF175eeDF5e8',
    registryBlock: 64870269n,
    receiver: '0x857B0Cc84742B24458FA7632FC70AF7C478e54AE',
    receiverBlock: 64882984n,
    verifier: '0x62932522aD51c7674EfdC6eEEd9ff34d2cC9c8bb',
  },
  unichain: {
    rpc: 'https://unichain-sepolia-rpc.publicnode.com',
    vault: '0x21AB80a429b48Cc4dFBE35308096930472f56954',
    deploymentBlock: 68989688n,
  },
  lasna: {
    rpc: 'https://lasna-rpc.rnk.dev/',
    reactive: '0x50F06f109762F5100678F3Ee48b01bd08fCef167',
    deploymentBlock: 9481820n,
  },
} as const;

export const financialWriteNotice =
  'Financial submission and wallet signing are disabled pending operational approval. The deployed callback route requires verified configuration, gas, subscription, and reserves before a financial demonstration.';
