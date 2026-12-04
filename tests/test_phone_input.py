import os
import unittest
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from main import ClipboardInputSession


class ClipboardInputSessionTests(unittest.TestCase):
    def setUp(self):
        address = os.environ.get("CLIPBOARD_TEST_ADDRESS", "127.0.0.1")
        self.session = ClipboardInputSession(address, timeout=10)

    def tearDown(self):
        self.session.close()

    def test_phone_page_loads_while_waiting(self):
        with urlopen(self.session.url, timeout=3) as response:
            page = response.read().decode("utf-8")

        self.assertEqual(response.status, 200)
        self.assertIn("手机输入", page)
        self.assertIn("<textarea", page)

    def test_submission_is_available_to_deck_and_only_accepted_once(self):
        value = "Deck 剪贴板测试"
        request = Request(
            self.session.url,
            data=urlencode({"text": value}).encode("utf-8"),
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            method="POST",
        )
        with urlopen(request, timeout=3) as response:
            self.assertEqual(response.status, 200)

        self.assertEqual(self.session.status(), {"status": "received", "text": value})

        duplicate = Request(
            self.session.url,
            data=urlencode({"text": "重复提交"}).encode("utf-8"),
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            method="POST",
        )
        try:
            urlopen(duplicate, timeout=3)
        except HTTPError as error:
            self.assertEqual(error.code, 409)
            error.close()
        else:
            self.fail("session accepted more than one submission")


if __name__ == "__main__":
    unittest.main()
