"""One-off script to create a test user, accounts, and billers so we have a
realistic demo to log into. Run with:  venv\\Scripts\\python.exe scripts\\seed.py

Safe to re-run: it checks for existing rows by email/name before inserting.
If an older run already created rows under the old "Demo ..." names, this
script renames them to the friendly names below instead of duplicating them.

Demo login: demo@bolobill.local / demo123
"""

import asyncio

from sqlalchemy import select

from sqlalchemy.orm import selectinload

from app.core.security import hash_password
from app.db.session import AsyncSessionLocal
from app.models import Account, Biller, User

DEMO_EMAIL = "demo@bolobill.local"
DEMO_PASSWORD = "demo123"


async def _get_or_rename_account(session, user, old_name: str, new_name: str, **defaults) -> Account:
    account = await session.scalar(
        select(Account).where(Account.user_id == user.id, Account.name == new_name)
    )
    if account is not None:
        print(f"Account already exists: {account.id} ({new_name})")
        return account

    account = await session.scalar(
        select(Account).where(Account.user_id == user.id, Account.name == old_name)
    )
    if account is not None:
        account.name = new_name
        await session.flush()
        print(f"Renamed account {account.id}: {old_name!r} -> {new_name!r}")
        return account

    account = Account(user=user, name=new_name, **defaults)
    session.add(account)
    await session.flush()
    print(f"Created account: {account.id} ({new_name})")
    return account


async def _get_or_rename_biller(
    session, old_name: str, new_name: str, category: str, provider_reference: str | None = None
) -> Biller:
    biller = await session.scalar(select(Biller).where(Biller.name == new_name))
    if biller is not None:
        print(f"Biller already exists: {biller.id} ({new_name})")
        if provider_reference and biller.provider_reference != provider_reference:
            biller.provider_reference = provider_reference
            await session.flush()
        return biller

    biller = await session.scalar(select(Biller).where(Biller.name == old_name))
    if biller is not None:
        biller.name = new_name
        if provider_reference:
            biller.provider_reference = provider_reference
        await session.flush()
        print(f"Renamed biller {biller.id}: {old_name!r} -> {new_name!r}")
        return biller

    biller = Biller(name=new_name, category=category, provider_reference=provider_reference)
    session.add(biller)
    await session.flush()
    print(f"Created biller: {biller.id} ({new_name})")
    return biller


async def seed() -> None:
    async with AsyncSessionLocal() as session:
        user = await session.scalar(select(User).where(User.email == DEMO_EMAIL))
        if user is None:
            user = User(name="Demo User", email=DEMO_EMAIL, password_hash=hash_password(DEMO_PASSWORD))
            session.add(user)
            await session.flush()
            print(f"Created user: {user.id}")
        else:
            if not user.password_hash:
                user.password_hash = hash_password(DEMO_PASSWORD)
                await session.flush()
            print(f"User already exists: {user.id}")

        account = await _get_or_rename_account(
            session, user, "Demo Savings Account", "My Account",
            account_type="SAVINGS", balance=50000, currency="INR",
        )

        biller = await _get_or_rename_biller(
            session, "Electricity", "Tata Power", "ELECTRICITY", provider_reference="Acc No. 5012-3344-77"
        )

        extra_billers = [
            ("Internet Provider", "Airtel Broadband", "INTERNET", "Acc No. 8821-4490-12"),
            ("Water Board", "BWSSB Water Supply", "WATER", "Acc No. 2205-5890-13"),
            ("Landlord (Rent)", "Whitefield Apartment Rent", "RENT", "Acc No. 4510-2024-09"),
        ]
        for old_name, new_name, category, provider_reference in extra_billers:
            await _get_or_rename_biller(session, old_name, new_name, category, provider_reference)

        # A wider catalog of billers so the profile page has real choices
        # (mobile recharge, etc.). Each has its own distinct account number
        # (provider_reference) so they're clearly different accounts.
        catalog_billers = [
            ("Airtel Mobile", "MOBILE", "Acc No. 9845-0112-23"),
            ("Jio Mobile", "MOBILE", "Acc No. 9008-0334-45"),
        ]
        for name, category, provider_reference in catalog_billers:
            existing = await session.scalar(select(Biller).where(Biller.name == name))
            if existing is None:
                session.add(Biller(name=name, category=category, provider_reference=provider_reference))
                print(f"Created biller: {name}")
            elif existing.provider_reference != provider_reference:
                existing.provider_reference = provider_reference

        # Remove billers that are no longer part of the demo catalog.
        retired_billers = ["Netflix", "Spotify", "Indane Gas", "LIC Insurance"]
        for name in retired_billers:
            existing = await session.scalar(select(Biller).where(Biller.name == name))
            if existing is not None:
                await session.delete(existing)
                print(f"Removed biller: {name}")

        await session.flush()

        # Give the demo user a phone/address and a couple of default billers
        # so the profile page isn't empty on first login.
        if not user.phone:
            user.phone = "+91 98765 43210"
        if not user.address:
            user.address = "Flat 304, Whitefield Apartments, Bengaluru, KA 560066"

        user = await session.scalar(
            select(User).where(User.id == user.id).options(selectinload(User.billers))
        )
        airtel_broadband = await session.scalar(select(Biller).where(Biller.name == "Airtel Broadband"))
        for default_biller in (biller, airtel_broadband):
            if default_biller is not None and default_biller not in user.billers:
                user.billers.append(default_biller)

        await session.commit()

        print("\n--- Demo login ---")
        print(f"email:    {DEMO_EMAIL}")
        print(f"password: {DEMO_PASSWORD}")
        print("\n--- Use these IDs to test POST /bills ---")
        print(f"account_id (My Account): {account.id}")
        print(f"biller_id (Tata Power): {biller.id}")


if __name__ == "__main__":
    asyncio.run(seed())
