import urllib.request
from pathlib import Path
from xml.etree import ElementTree

feeds = {
    "air": ("https://www.aqhi.gov.hk/epd/ddata/html/out/aqhi_ind_rss_Eng.xml", "rss"),
    "traffic": ("https://resource.data.one.gov.hk/td/traffic-detectors/rawSpeedVol-all.xml", "raw_speed_volume_list"),
}
for key, (url, tag) in feeds.items():
    try:
        with urllib.request.urlopen(url, timeout=30) as response:
            payload = response.read()
        root = ElementTree.fromstring(payload)
        if any(node.tag.split("}")[-1] == tag for node in root.iter()):
            Path(f"site/data/{key}.xml").write_bytes(payload)
    except (OSError, ValueError, ElementTree.ParseError) as error:
        print(f"{key} unavailable: {error}")
