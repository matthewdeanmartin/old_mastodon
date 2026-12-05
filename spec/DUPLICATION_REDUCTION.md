# Distribution size and duplicated assets

**Status** — measurements for a future decision. The baseline is the local eight-client build measured on December 5, 2026. Sizes below are decimal MB of file contents before HTTP transfer compression.

| Directory contents | Total | Evidence of duplication |
| --- | ---: | --- |
| Client emoji directories | 74.47 MB | Hashing the files found 51.18 MB of additional byte-identical copies within these directories. Other files preserve version-specific artwork. |
| Client font directories | 63.06 MB | 50.11 MB of additional byte-identical copies. Five versions each carry 10.44 MB under `fonts/roboto/`. |
| English OCR language model | 54.62 MB | v3, v4, v4.3, v4.7 and v5 each contain the same 10,923,060-byte `ocr/lang-data/eng.traineddata.gz`. Keeping one copy would save 43,692,240 bytes per site tree. |

The local `dist` measured 475.19 MB. A fresh v4.3 build into an empty directory measured 56.77 MB versus 157.22 MB in the reused directory. About 100 MB of the apparent total came from previous v4.3 output, including a former `chunks/` layout. Use an empty output directory for each future baseline. Production and canary each contain a site tree.

## Questions before changing asset paths

- Re-measure a clean build. Group by byte length and then SHA-256. Within each identical group count `(copies − 1) × bytes`. Keep distinct emoji artwork and font variants separate.
- Measure cold and warm browser transfers when opening the picker, switching between two clients, opening an emoji picker and requesting OCR. Separate bytes stored on Pages from bytes actually requested. Two copies with different URLs can occupy separate cache entries.
- If sharing is worth pursuing, start with the English OCR data. Check the worker's URL resolution in each of the five clients. Compare rendered emoji and font appearance before considering those groups.
- Exercise project Pages, nested canary, portable and desktop builds. Verify that relative asset paths, same-origin loading and offline availability survive any proposed change.
