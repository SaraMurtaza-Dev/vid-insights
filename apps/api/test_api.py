import requests
import sys

def test_analyze():
    url = "http://localhost:8000/api/analyze"
    # A short, popular video: "Me at the zoo"
    payload = {"url": "https://www.youtube.com/watch?v=jNQXAC9IVRw"}
    
    print(f"Testing {url} with payload: {payload}")
    try:
        response = requests.post(url, json=payload)
        if response.status_code == 200:
            print("Success!")
            print(response.json())
        else:
            print(f"Failed with status code: {response.status_code}")
            print(response.text)
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    test_analyze()
