from decimal import Decimal
from typing import Annotated

from pydantic import AfterValidator, EmailStr, Field, PlainSerializer, StringConstraints

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)]
Password = Annotated[str, Field(min_length=8, max_length=100)]
Email = Annotated[EmailStr, AfterValidator(str.lower), Field(max_length=255)]
Phone = Annotated[
    str, StringConstraints(strip_whitespace=True, pattern=r"^\+?[0-9 ()-]{7,20}$", max_length=32)
]
# Exact in Python and in the database, a plain number in JSON.
Quantity = Annotated[Decimal, PlainSerializer(float, return_type=float, when_used="json")]
