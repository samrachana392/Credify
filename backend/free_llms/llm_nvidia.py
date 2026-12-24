from langchain_openai import ChatOpenAI
import os
from dotenv import load_dotenv

load_dotenv()

NVIDIA_API_KEY = os.getenv("NVIDIA_API_KEY")

if not NVIDIA_API_KEY:
    raise ValueError("NVIDIA_API_KEY is missing")

llm = ChatOpenAI(
    model="nvidia/nemotron-3.5-super-vl-120b-a12b",
    base_url="https://integrate.api.nvidia.com/v1",
    api_key=NVIDIA_API_KEY,
    temperature=0.2,
    max_tokens=10000,
    timeout=120,
    max_retries=2,
)