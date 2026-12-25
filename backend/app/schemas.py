from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

class ProfileIn(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None

class KycIn(BaseModel):
    full_name: str
    date_of_birth: str
    phone: str
    address: str
    district: str
    citizenship_number: str
    additional_identity_info: Optional[str] = None

class ReviewIn(BaseModel):
    status: str
    correction_reason: Optional[str] = None

class FinancialProfileIn(BaseModel):
    employment_type: str
    occupation: str
    business_or_employer_name: Optional[str] = None
    income_pattern: str
    income_history_months: int = Field(ge=0)
    income_stability_description: Optional[str] = None
    average_monthly_income: float = Field(ge=0)
    monthly_household_expenses: float = Field(ge=0)
    existing_monthly_loan_installments: float = Field(ge=0)
    savings_balance: float = Field(ge=0)
    number_of_dependents: int = Field(ge=0)

class IncomeSourceIn(BaseModel):
    source_type: str
    description: Optional[str] = None
    estimated_amount: float = Field(ge=0)
    amount_period: str
    frequency: str
    active: bool = True

class FinancialAssetIn(BaseModel):
    asset_type: Literal["land", "house", "vehicle", "equipment", "other"]
    description: Optional[str] = None
    ownership_status: Literal["sole", "shared", "family", "leased", "other"]
    location: str
    property_identifier: Optional[str] = None
    estimated_market_value: float = Field(ge=0)
    already_pledged: bool = False
    pledged_details: Optional[str] = None

class FinancingApplicationIn(BaseModel):
    requested_amount: float = Field(gt=0)
    financing_purpose: str
    requested_tenure_months: int = Field(gt=0)
    additional_information: Optional[str] = None
    selected_collateral_asset_ids: list[str] = Field(default_factory=list)

class FinancingApplicationDecisionIn(BaseModel):
    status: Literal["Approved", "Rejected", "Information Requested"]
    reason: str = Field(min_length=1, max_length=1000)

    @field_validator("reason")
    @classmethod
    def require_nonblank_reason(cls, value: str) -> str:
        reason = value.strip()
        if not reason:
            raise ValueError("A reason is required for every application decision.")
        return reason


class ClarifyChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=1500)
    selected_agent: Optional[
        Literal["document", "income", "credit_scoring", "compliance", "decision"]
    ] = None

    @field_validator("message")
    @classmethod
    def require_nonblank_message(cls, value: str) -> str:
        message = value.strip()
        if not message:
            raise ValueError("Enter a question for Clarify.")
        return message
