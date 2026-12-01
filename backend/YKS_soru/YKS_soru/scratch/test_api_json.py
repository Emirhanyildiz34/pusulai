import os
from openai import OpenAI
from dotenv import load_dotenv
import json

load_dotenv()
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "").strip()

client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=OPENROUTER_API_KEY,
)

print("Sending JSON request...")
try:
    response = client.chat.completions.create(
        model="deepseek/deepseek-chat",
        messages=[
            {"role": "system", "content": "You are a JSON generator. Respond only in JSON."},
            {"role": "user", "content": "Generate a simple question object with keys: question, answer"}
        ],
        max_tokens=100,
        response_format={"type": "json_object"}
    )
    print("Response:")
    print(response.choices[0].message.content)
except Exception as e:
    print("Error:", e)
