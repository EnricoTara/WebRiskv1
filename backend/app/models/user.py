"""User ORM model (placeholder — authentication belum di-implement)."""
import uuid
from enum import Enum as PyEnum

from sqlalchemy import Enum, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin


class UserRole(str, PyEnum):
    JUNIOR_ANALYST = "JUNIOR_ANALYST"
    SECURITY_ANALYST = "SECURITY_ANALYST"
    SENIOR_ANALYST = "SENIOR_ANALYST"
    IR_ENGINEER = "IR_ENGINEER"
    IR_LEAD = "IR_LEAD"
    ADMIN = "ADMIN"


class User(Base, TimestampMixin):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        Enum(UserRole, name="user_role"),
        default=UserRole.SECURITY_ANALYST,
        nullable=False,
    )
    is_active: Mapped[bool] = mapped_column(default=True, nullable=False)

    def __repr__(self) -> str:
        return f"<User id={self.id} email={self.email!r} role={self.role}>"
