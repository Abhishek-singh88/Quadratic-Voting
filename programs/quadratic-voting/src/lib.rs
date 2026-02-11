use anchor_lang::prelude::*;

declare_id!("DgWPEUTgJtiF6rvpiWwcuPvs5WGuCDES4JEKiLc8nECC");

#[program]
pub mod quadratic_voting {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        msg!("Greetings from: {:?}", ctx.program_id);
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Initialize {}
