# folio-robots

Robots that use [Folio](https://folio-browser.github.io) the way nobody should, to find bugs before people do. They run on GitHub's computers, on Windows and Linux.

- `settings.js` presses every control on a Settings page and reports the ones that do nothing.
- `tabs.js` does random things with tabs, folders, spaces and splits, and checks after each step that no tab got lost. The same seed gives the same run.
- `robot.py` starts Folio with an empty profile, runs one of them, and also kills Folio in the middle to see if every tab comes back.

Folio gets no internet access during the tests.
