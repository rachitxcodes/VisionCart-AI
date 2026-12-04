"""Idempotent production user bootstrap script for VisionCart AI.

Creates initial Admin and Cashier accounts from environment variables without
embedding default credentials in source code or resetting existing records.

Run from the backend directory after `alembic upgrade head`:
    python -m app.bootstrap_users

Environment variables:
    BOOTSTRAP_ADMIN_EMAIL       Admin login email (required unless --cashier-only)
    BOOTSTRAP_ADMIN_PASSWORD    Admin password, min 8 chars (required if admin does not exist)
    BOOTSTRAP_ADMIN_NAME        Optional display name (default: "VisionCart Administrator")
    BOOTSTRAP_CASHIER_EMAIL     Cashier login email (optional if --admin-only)
    BOOTSTRAP_CASHIER_PASSWORD  Cashier password, min 8 chars (required if cashier email is set)
    BOOTSTRAP_CASHIER_NAME      Optional display name (default: "VisionCart Cashier")
"""

import argparse
import os
from typing import Optional

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.user import User, UserRole

DISALLOWED_DEV_PASSWORDS = {"admin@1234", "cashier@1234", "password", "12345678"}


def validate_password(password: str, label: str) -> str:
    """Validate that a bootstrap password meets minimum production strength."""
    if not password or len(password) < 8:
        raise ValueError(f"{label} password must be at least 8 characters long.")
    if password.strip().lower() in DISALLOWED_DEV_PASSWORDS:
        raise ValueError(
            f"{label} password uses a disallowed development default. Choose a strong password."
        )
    return password


def ensure_user(
    db: Session,
    email: str,
    password: Optional[str],
    full_name: str,
    role: UserRole,
    update_existing_password: bool = False,
    dry_run: bool = False,
) -> str:
    """Idempotently create a user or preserve an existing account."""
    normalized_email = email.strip().lower()
    if not normalized_email or "@" not in normalized_email:
        raise ValueError(f"Invalid email address for {role.value}: '{email}'")

    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing:
        if update_existing_password:
            valid_password = validate_password(password or "", role.value)
            if not dry_run:
                existing.hashed_password = hash_password(valid_password)
                existing.role = role.value
                existing.is_active = True
                existing.full_name = full_name
            return f"UPDATE email={normalized_email} role={role.value}"
        return f"KEEP email={normalized_email} role={existing.role} id={existing.id}"

    valid_password = validate_password(password or "", role.value)
    if not dry_run:
        user = User(
            email=normalized_email,
            hashed_password=hash_password(valid_password),
            full_name=full_name,
            role=role.value,
            is_active=True,
        )
        db.add(user)
        db.flush()
    return f"CREATE email={normalized_email} role={role.value}"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate environment variables and print actions without writing to the database.",
    )
    parser.add_argument(
        "--update-existing-passwords",
        action="store_true",
        help="Update passwords and role/active status if the target email already exists.",
    )
    parser.add_argument(
        "--admin-only",
        action="store_true",
        help="Only bootstrap the admin account.",
    )
    parser.add_argument(
        "--cashier-only",
        action="store_true",
        help="Only bootstrap the cashier account.",
    )
    args = parser.parse_args()

    if args.admin_only and args.cashier_only:
        parser.error("--admin-only and --cashier-only cannot be used together.")

    from app.core.database import SyncSessionLocal

    admin_email = os.getenv("BOOTSTRAP_ADMIN_EMAIL", "").strip()
    admin_password = os.getenv("BOOTSTRAP_ADMIN_PASSWORD")
    admin_name = os.getenv("BOOTSTRAP_ADMIN_NAME", "VisionCart Administrator").strip() or "VisionCart Administrator"

    cashier_email = os.getenv("BOOTSTRAP_CASHIER_EMAIL", "").strip()
    cashier_password = os.getenv("BOOTSTRAP_CASHIER_PASSWORD")
    cashier_name = os.getenv("BOOTSTRAP_CASHIER_NAME", "VisionCart Cashier").strip() or "VisionCart Cashier"

    actions = []
    db = SyncSessionLocal()
    try:
        if not args.cashier_only:
            if not admin_email:
                raise RuntimeError(
                    "BOOTSTRAP_ADMIN_EMAIL is required (or pass --cashier-only)."
                )
            actions.append(
                ensure_user(
                    db=db,
                    email=admin_email,
                    password=admin_password,
                    full_name=admin_name,
                    role=UserRole.ADMIN,
                    update_existing_password=args.update_existing_passwords,
                    dry_run=args.dry_run,
                )
            )

        if not args.admin_only and cashier_email:
            actions.append(
                ensure_user(
                    db=db,
                    email=cashier_email,
                    password=cashier_password,
                    full_name=cashier_name,
                    role=UserRole.CASHIER,
                    update_existing_password=args.update_existing_passwords,
                    dry_run=args.dry_run,
                )
            )
        elif not args.admin_only and not cashier_email:
            actions.append("SKIP cashier (BOOTSTRAP_CASHIER_EMAIL not set)")

        if args.dry_run:
            db.rollback()
            for action in actions:
                print(f"[Dry-Run] {action}")
            return

        db.commit()
        for action in actions:
            print(f"[Bootstrap] {action}")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
