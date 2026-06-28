# Privacy Policy for JSON Formatter DevKit

**Effective Date:** June 28, 2026

At JSON Formatter DevKit, we are committed to protecting your privacy. This Privacy Policy explains our practices regarding data collection and usage for our Google Chrome extension.

## 1. No Data Collection or Transmission
JSON Formatter DevKit does **not** collect, store, or transmit any personal data, web browsing history, or any other information. 
* All operations, including JSON formatting, HTTP header injection, and network request monitoring, are performed **entirely locally** on your device.
* No data is sent to external servers, third-party analytics services, or the extension developers.

## 2. Explanation of Permissions Used
To provide its functionality, the extension requires the following permissions. Here is why they are needed:
* **`declarativeNetRequest`**: Used to modify and inject custom HTTP headers (such as authorization tokens or API keys) into specific web requests as defined by your custom rules. This helps you test and debug API endpoints.
* **`webRequest`**: Used to monitor HTTP request and response timings (such as page load duration, headers, and status codes) so you can inspect them directly within the extension's popup interface.
* **`storage`**: Used to save your custom header injection rules and temporary network metrics locally in your browser.
* **`<all_urls>` (Host Permissions)**: Necessary to allow the extension to format JSON files and inject custom HTTP headers on any website or local API endpoint where you choose to use it.

## 3. Data Security
Because no data is collected, stored, or transmitted, there is no risk of data breach or misuse. All temporary information processed in-memory or stored via Chrome's storage API remains secure within your local browser profile.

## 4. Changes to This Privacy Policy
We may update this Privacy Policy from time to time. Any changes will be posted within the repository and will take effect immediately.

## 5. Contact Us
If you have any questions or feedback regarding this Privacy Policy, please feel free to open an issue in this repository.
