import orjson
import tenacity
import pydantic
import sympy
import sys

print("Python Interpreter:", sys.executable)
print("orjson version:", orjson.__version__)
print("tenacity version:", tenacity.__version__)
print("pydantic version:", pydantic.VERSION)
print("sympy version:", sympy.__version__)
print("Success: All modules imported!")
