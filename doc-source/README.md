# Momu Foods design documents: source

The Word files in the folder above are built from these scripts. Edit the scripts, not the Word files, so every change stays in one place.

| File | Builds |
|---|---|
| docs.js | 00 System Overview, 01 Student App, 02 Shop App, 03 Rider App, 04 Admin Panel |
| features.js | The "Features in detail" sections inside 01–04 |
| db05.js | 05 Database Design |
| techdocs.js | 06 Backend and API, 07 Infrastructure, 08 Tools and Services, 09 Testing and Quality |
| lib.js | Shared layout: cover page, headings, tables, version and change note |
| render.ps1 | Turns a PDF page into a picture, for checking the layout |

## Rebuild

1. `npm install` (first time only)
2. Close the documents in Word.
3. `npm run build` (writes into the folder above; set OUT to write elsewhere)
4. Open each file in Word and update the contents list (Word: right-click the contents, Update Field), or let Claude do it.
