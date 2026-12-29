# Navigation layout
- Keep collapse preferences on the device, mobile primary actions in the fixed bottom navigation, and workspace/account switching in navigation. Why: consistent access without changing workspace records.
- Apply bounded panel and navigation scrolling in navigation.css after shared styles. Why: legacy flex/grid rules must not shrink long drawer content instead of scrolling it.