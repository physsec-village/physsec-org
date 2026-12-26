# Physical Security Village bypass simulators

The [2023 Village gallery](https://web.archive.org/web/20230822231423/https://physsec.org/bypass-games/) credits the Village and offers the games under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The restored gallery lives at `/games`. Each exercise is a standalone desktop page, with relative assets so the same links work in development and production. Keep the legacy pages in quirks mode. Their tool positioning uses unitless CSS lengths.

## Sources and adaptations

- The alarm [HTML](https://web.archive.org/web/20230722144812id_/https://physsec.org/games/alarm_wire/new/alarm.html?EOLseries=0&EOLshunt=Infinity&NC=&regOK=6,20&regAlarm=0,6) reads the ten original query strings from the gallery. The restoration limits configuration to own properties and fixes removal of the temporary soldering cursor.
- [HID](https://web.archive.org/web/20220523220356id_/https://www.physsec.org/games/combo/hid.html), [latch](https://web.archive.org/web/20230424014351id_/https://physsec.org/games/slip/slip.html), [Mircom](https://web.archive.org/web/20230823154758id_/https://physsec.org/games/enterphone/mircom.html) and [Linear](https://web.archive.org/web/20230722144556id_/https://physsec.org/games/enterphone/linear.html) use archived HTML with page titles and explicit encodings. The accompanying files came from [Wayback captures](https://web.archive.org/cdx/search/cdx?url=physsec.org%2Fgames%2F&matchType=prefix&output=json&collapse=urlkey).
- [Ege Feyzioglu’s magnet game](https://github.com/egefeyzioglu/magnet-bypass-game/tree/23e9ccdabc7a17ef0b3be8ecfe304a760b7f452e) retains its [GPL terms](magnet/LICENSE) and the Village permission in the script header. The static port combines both levels, uses the bundled Three.js r119 module, replaces PHP and jQuery with browser APIs, and renders on changes. The original unused wood texture request and disabled needle grid are omitted. Models contain their own textures. See [Three.js license](magnet/js/three.LICENSE).

The August 2021 Lock Bypass Village captures supplied [HID_button_pressed.png](https://web.archive.org/web/20210812140830id_/https://bypassvillage.org/games/combo/HID/HID_button_pressed.png), [marker.cur](https://web.archive.org/web/20210812102358id_/https://bypassvillage.org/games/combo/marker.cur) and [uv_light_off.png](https://web.archive.org/web/20210812063109id_/https://bypassvillage.org/games/combo/uv_light_off.png).

## Artwork to replace

Magenta and black checkerboards mark missing assets. Keep the displayed size and mouse hotspot when restoring them.

- `alarm_wire/new/` uses placeholders for `DPDT0.png`, `door_open.png`, `iron.png` and `tap.png`. The five original `alligator_clip_{black,green,red,white,yellow}_open.png` cursors share `alligator_clip_missing_open.png` in the clip tool.
- `combo/` uses a placeholder for `sausage.png`. The napkin and optional sausage cursors (`napkin.cur`, `sausage.cur`, `sausage.ani`) share `missing-cursor.png`.
