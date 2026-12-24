from langchain_openai import ChatOpenAI
import os
from dotenv import load_dotenv

load_dotenv()

OPEN_ROUTER_API_KEY = os.getenv("OPEN_ROUTER_API_KEY")

if not OPEN_ROUTER_API_KEY:
    raise ValueError("OPEN_ROUTER_API_KEY is missing. Add it to .env")

llm = ChatOpenAI(
    model="nvidia/nemotron-3.5-super-vl:free",
    base_url="https://openrouter.ai/api/v1",
    api_key=OPEN_ROUTER_API_KEY,
    temperature=0,
    max_tokens=4000
)