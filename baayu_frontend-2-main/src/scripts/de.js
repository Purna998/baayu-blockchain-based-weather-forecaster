import {
  Connection,
  Keypair,
  PublicKey,
  clusterApiUrl,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";

import {
  getAssociatedTokenAddress,
  createAssociatedTokenAccountInstruction,
} from "@solana/spl-token";

import bs58 from "bs58";

// =====================================================
// CONFIG
// =====================================================
const PROGRAM_ID = new PublicKey(
  "DVicVozhh4y38dA6iCzfPp2c4xj5Q29mJq6HgF5Eufiz"
);

const DEEPING_MINT = new PublicKey(
  "DPg3P2U4syj8eGL6rRqMqhUfDayxVunh7Fmcowwh6hsj"
);

const connection = new Connection(
  "https://api.devnet.solana.com",
  "confirmed"
);
// =====================================================
// PAYER
// =====================================================
const base58Key =
  "uSTTBz7ZJfgDHgcyHSFCkKCFUUSa3BsJdevpHn8adiNSMqxc8YqDCoVQfsVwHf3fgo8TYby1WSscYprGKAqkW8Z";

const payer = Keypair.fromSecretKey(bs58.decode(base58Key));

// =====================================================
// TREASURY + STAKING PDA
// =====================================================
const [treasuryAuthority] = PublicKey.findProgramAddressSync(
  [Buffer.from("treasury")],
  PROGRAM_ID
);

const [stakingVaultAuthority] = PublicKey.findProgramAddressSync(
  [Buffer.from("staking_vault")],
  PROGRAM_ID
);

// =====================================================
// INIT TREASURY + STAKING VAULT
// =====================================================
async function initVaults() {
  console.log("🚀 Initializing vaults...");

  // =====================================================
  // 1. TREASURY ATA
  // =====================================================
  const treasuryATA = await getAssociatedTokenAddress(
    DEEPING_MINT,
    treasuryAuthority,
    true
  );

  const treasuryInfo = await connection.getAccountInfo(treasuryATA);

  if (!treasuryInfo) {
    console.log("📦 Creating Treasury ATA...");

    const tx1 = new Transaction().add(
      createAssociatedTokenAccountInstruction(
        payer.publicKey,
        treasuryATA,
        treasuryAuthority,
        DEEPING_MINT
      )
    );

    const sig1 = await sendAndConfirmTransaction(connection, tx1, [payer]);

    console.log("✅ Treasury ATA created:", treasuryATA.toBase58());
    console.log("TX:", sig1);
  } else {
    console.log("✅ Treasury already exists");
  }

  // =====================================================
  // 2. STAKING VAULT ATA
  // =====================================================
  const stakingVaultATA = await getAssociatedTokenAddress(
    DEEPING_MINT,
    stakingVaultAuthority,
    true
  );

  const vaultInfo = await connection.getAccountInfo(stakingVaultATA);

  if (!vaultInfo) {
    console.log("📦 Creating Staking Vault ATA...");

    const tx2 = new Transaction().add(
      createAssociatedTokenAccountInstruction(
        payer.publicKey,        // payer
        stakingVaultATA,        // ATA
        stakingVaultAuthority,  // owner (PDA)
        DEEPING_MINT
      )
    );

    const sig2 = await sendAndConfirmTransaction(connection, tx2, [payer]);

    console.log("🔒 Staking Vault ATA created:", stakingVaultATA.toBase58());
    console.log("TX:", sig2);
  } else {
    console.log("✅ Staking Vault already exists");
  }

  console.log("\n🎯 FINAL ADDRESSES");
  console.log("TREASURY:", treasuryATA.toBase58());
  console.log("STAKING VAULT:", stakingVaultATA.toBase58());
}

initVaults().catch(console.error);