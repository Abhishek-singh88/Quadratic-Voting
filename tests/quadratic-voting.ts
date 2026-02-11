import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { QuadraticVoting } from "../target/types/quadratic_voting";
import { assert } from "chai";
import {
  createMint,
  getOrCreateAssociatedTokenAccount,
  mintTo,
} from "@solana/spl-token";

describe("quadratic-voting", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.quadraticVoting as Program<QuadraticVoting>;
  const creator = provider.wallet as anchor.Wallet;

  it("init dao, init proposal, cast vote", async () => {
    const daoName = `dao-${Date.now()}`;
    const metadata = "ipfs://proposal-metadata";
    const [daoPda] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("dao"), creator.publicKey.toBuffer(), Buffer.from(daoName)],
      program.programId
    );

    await program.methods
      .initDao(daoName)
      .accounts({
        creator: creator.publicKey,
        daoAccount: daoPda,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    const daoBeforeProposal = await program.account.dao.fetch(daoPda);
    assert.equal(daoBeforeProposal.name, daoName);
    assert.equal(daoBeforeProposal.authority.toBase58(), creator.publicKey.toBase58());
    assert.equal(daoBeforeProposal.proposalCount.toNumber(), 0);

    const proposalIndex = new anchor.BN(0).toArrayLike(Buffer, "le", 8);
    const [proposalPda] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("proposal"), daoPda.toBuffer(), proposalIndex],
      program.programId
    );

    await program.methods
      .initProposal(metadata)
      .accounts({
        creator: creator.publicKey,
        daoAccount: daoPda,
        proposal: proposalPda,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    const daoAfterProposal = await program.account.dao.fetch(daoPda);
    const proposal = await program.account.proposal.fetch(proposalPda);
    assert.equal(daoAfterProposal.proposalCount.toNumber(), 1);
    assert.equal(proposal.authority.toBase58(), creator.publicKey.toBase58());
    assert.equal(proposal.metadata, metadata);
    assert.equal(proposal.yesVoteCount.toNumber(), 0);
    assert.equal(proposal.noVoteCount.toNumber(), 0);

    const mint = await createMint(
      provider.connection,
      creator.payer,
      creator.publicKey,
      null,
      0
    );
    const creatorTokenAccount = await getOrCreateAssociatedTokenAccount(
      provider.connection,
      creator.payer,
      mint,
      creator.publicKey
    );
    await mintTo(
      provider.connection,
      creator.payer,
      mint,
      creatorTokenAccount.address,
      creator.payer,
      100
    );

    const [votePda] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("vote"), creator.publicKey.toBuffer(), proposalPda.toBuffer()],
      program.programId
    );

    await program.methods
      .castVote(1)
      .accounts({
        voter: creator.publicKey,
        dao: daoPda,
        proposal: proposalPda,
        voteAccount: votePda,
        creatorTokenAccount: creatorTokenAccount.address,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    const vote = await program.account.vote.fetch(votePda);
    const proposalAfterVote = await program.account.proposal.fetch(proposalPda);
    assert.equal(vote.authority.toBase58(), creator.publicKey.toBase58());
    assert.equal(vote.voteType, 1);
    assert.equal(vote.voteCredits.toNumber(), 10);
    assert.equal(proposalAfterVote.yesVoteCount.toNumber(), 10);
    assert.equal(proposalAfterVote.noVoteCount.toNumber(), 0);
  });
});
