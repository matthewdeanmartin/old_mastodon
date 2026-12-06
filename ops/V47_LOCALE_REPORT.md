# Mastodon v4.7.7 locale coverage by speaker population

106 rows shown. Mastodon ships 106 frontend catalogs and lists 97 of those in its available-locale configuration.
Of the Mastodon-enabled catalogs, 57 have no open entries and 40 have 37,631 entries to translate or review.
[Upstream locale configuration](https://raw.githubusercontent.com/mastodon/mastodon/9ba2d5bba7c5bc09846951e4d0423a74fb7eecb2/config/initializers/i18n.rb) · [Pinned frontend catalogs](https://github.com/mastodon/mastodon/tree/9ba2d5bba7c5bc09846951e4d0423a74fb7eecb2/app/javascript/mastodon/locales)

The speaker column estimates first- and second-language users with enough fluency to use a software interface. It sums territory population × language share from CLDR, taking the largest share across overlapping scripts and written standards in each territory. Locale variants that share a speaker group share its estimate. Those estimates cannot be added together.
[Unicode CLDR population definition](https://cldr.unicode.org/index/cldr-spec/definitions) · [CLDR 49.0.0 territory data](https://raw.githubusercontent.com/unicode-org/cldr-json/49.0.0/cldr-json/cldr-core/supplemental/territoryInfo.json)

Chinese variants share the CLDR Chinese estimate. Both Hokkien catalogs use the broader Min Nan estimate. The Punjabi estimate spans scripts while the shipped catalog uses Gurmukhi. An em dash indicates that there is no comparable global estimate in this report. A 2024 community estimate put fluent Klingon speakers at roughly 40–60, which uses a different threshold from CLDR.
[Klingon community estimate](https://lists.kli.org/archives/list/tlhingan-hol%40lists.kli.org/thread/EE3GPPLZDBA5ARYG5R5HZYHPIYK6CP24/) · [Toki Pona speaker context](https://tokipona.org/universal_language)

Mastodon gaps are missing, blank or placeholder-incompatible entries out of 1394 English messages after active overlays. Review counts are valid entries that still match English and lack an explicit approval. English variants may use the same wording. Shared gaps count absent entries out of 265 project labels. British English inherits the default English labels, so its inherited labels are excluded from the open total. Pending overlays are excluded from the counts.

| Catalog | Language or variant | Mastodon upstream | Speaker group | Global speakers ≈ | UI gaps | UI review | Shared gaps | Total open |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| `en` | English | Enabled | en | 1.73B | 0 | 0 | 0 | 0 |
| `en-GB` | British English | Enabled | en | 1.73B | 0 | 0 | 265 inherited | 0 |
| `zh-CN` | Chinese (China) | Enabled | zh | 1.32B | 0 | 0 | 0 | 0 |
| `zh-HK` | Chinese (Hong Kong SAR China) | Enabled | zh | 1.32B | 0 | 0 | 0 | 0 |
| `zh-TW` | Chinese (Taiwan) | Enabled | zh | 1.32B | 0 | 0 | 0 | 0 |
| `hi` | Hindi | Enabled | hi | 580M | 0 | 0 | 0 | 0 |
| `es` | Spanish | Enabled | es | 512M | 0 | 0 | 0 | 0 |
| `es-AR` | Spanish (Argentina) | Enabled | es | 512M | 0 | 0 | 0 | 0 |
| `es-MX` | Mexican Spanish | Enabled | es | 512M | 0 | 0 | 0 | 0 |
| `ar` | Arabic | Enabled | ar | 379M | 0 | 0 | 0 | 0 |
| `fr` | French | Enabled | fr | 333M | 0 | 0 | 0 | 0 |
| `fr-CA` | Canadian French | Enabled | fr | 333M | 0 | 0 | 0 | 0 |
| `ur` | Urdu | Enabled | ur | 313M | 0 | 0 | 0 | 0 |
| `bn` | Bangla | Enabled | bn | 280M | 0 | 0 | 0 | 0 |
| `pt-BR` | Brazilian Portuguese | Enabled | pt | 249M | 0 | 0 | 0 | 0 |
| `pt-PT` | European Portuguese | Enabled | pt | 249M | 0 | 0 | 0 | 0 |
| `pa` | Punjabi | Enabled | pa | 220M | 0 | 0 | 0 | 0 |
| `ru` | Russian | Enabled | ru | 208M | 0 | 0 | 0 | 0 |
| `id` | Indonesian | Enabled | id | 181M | 0 | 0 | 0 | 0 |
| `de` | German | Enabled | de | 143M | 0 | 0 | 0 | 0 |
| `ja` | Japanese | Enabled | ja | 118M | 0 | 0 | 0 | 0 |
| `te` | Telugu | Enabled | te | 101M | 0 | 0 | 0 | 0 |
| `mr` | Marathi | Enabled | mr | 98.6M | 0 | 0 | 0 | 0 |
| `vi` | Vietnamese | Enabled | vi | 92.4M | 0 | 0 | 0 | 0 |
| `ta` | Tamil | Enabled | ta | 90.8M | 0 | 0 | 0 | 0 |
| `fa` | Persian | Enabled | fa | 89.2M | 0 | 0 | 0 | 0 |
| `tr` | Turkish | Enabled | tr | 82.4M | 0 | 0 | 0 | 0 |
| `ko` | Korean | Enabled | ko | 79.3M | 0 | 0 | 0 | 0 |
| `fil` | Filipino | Catalog only | fil | 73.4M | 0 | 0 | 0 | 0 |
| `it` | Italian | Enabled | it | 70.5M | 0 | 0 | 0 | 0 |
| `th` | Thai | Enabled | th | 56M | 0 | 0 | 0 | 0 |
| `kn` | Kannada | Enabled | kn | 52.1M | 0 | 0 | 0 | 0 |
| `ml` | Malayalam | Enabled | ml | 45.9M | 0 | 0 | 0 | 0 |
| `pl` | Polish | Enabled | pl | 41.5M | 0 | 0 | 0 | 0 |
| `nan-TW` | Taiwanese Hokkien (Taiwan) | Enabled | nan | 40.7M | 0 | 0 | 0 | 0 |
| `tai` | Taiwanese Hokkien (romanized) | Catalog only | nan | 40.7M | 1,326 | 0 | 265 | 1,591 |
| `my` | Burmese | Enabled | my | 37.2M | 0 | 0 | 0 | 0 |
| `ms` | Malay | Enabled | ms | 37.1M | 0 | 0 | 0 | 0 |
| `uz` | Uzbek | Catalog only | uz | 33.7M | 1,100 | 2 | 265 | 1,367 |
| `nl` | Dutch | Enabled | nl | 32.9M | 0 | 0 | 0 | 0 |
| `az` | Azerbaijani | Catalog only | az | 32.4M | 402 | 8 | 142 | 552 |
| `ig` | Igbo | Enabled | ig | 30.8M | 0 | 0 | 0 | 0 |
| `uk` | Ukrainian | Enabled | uk | 24.7M | 0 | 0 | 0 | 0 |
| `ne` | Nepali | Catalog only | ne | 21.7M | 1,192 | 1 | 265 | 1,458 |
| `ro` | Romanian | Enabled | ro | 20M | 0 | 0 | 0 | 0 |
| `si` | Sinhala | Enabled | si | 14.9M | 0 | 0 | 0 | 0 |
| `kk` | Kazakh | Enabled | kk | 14.7M | 1,041 | 0 | 198 | 1,239 |
| `sv` | Swedish | Enabled | sv | 13.3M | 0 | 0 | 0 | 0 |
| `cs` | Czech | Enabled | cs | 13.2M | 0 | 0 | 0 | 0 |
| `hu` | Hungarian | Enabled | hu | 12.3M | 0 | 0 | 0 | 0 |
| `el` | Greek | Enabled | el | 12.2M | 0 | 0 | 0 | 0 |
| `af` | Afrikaans | Enabled | af | 9.97M | 1,136 | 3 | 215 | 1,354 |
| `he` | Hebrew | Enabled | he | 9.4M | 2 | 6 | 117 | 125 |
| `zgh` | Standard Moroccan Tamazight | Enabled | zgh | 8.23M | 1,230 | 0 | 265 | 1,495 |
| `ca` | Catalan | Enabled | ca | 8.22M | 269 | 13 | 123 | 405 |
| `ug` | Uyghur | Enabled | ug | 8.2M | 1,295 | 0 | 265 | 1,560 |
| `sr` | Serbian | Enabled | sr | 7.8M | 735 | 1 | 160 | 896 |
| `sr-Latn` | Serbian (Latin) | Enabled | sr | 7.8M | 712 | 5 | 265 | 982 |
| `bg` | Bulgarian | Enabled | bg | 7.68M | 346 | 1 | 133 | 480 |
| `ku` | Northern Kurdish (Kurmanji) | Enabled | ku | 7.28M | 840 | 3 | 197 | 1,040 |
| `da` | Danish | Enabled | da | 7.25M | 0 | 0 | 0 | 0 |
| `sk` | Slovak | Enabled | sk | 6.81M | 511 | 3 | 135 | 649 |
| `sq` | Albanian | Enabled | sq | 6.8M | 0 | 0 | 0 | 0 |
| `hr` | Croatian | Enabled | hr | 6.79M | 910 | 5 | 189 | 1,104 |
| `fi` | Finnish | Enabled | fi | 5.79M | 0 | 0 | 0 | 0 |
| `ckb` | Central Kurdish | Enabled | ckb | 5.61M | 865 | 3 | 265 | 1,133 |
| `nn` | Norwegian Nynorsk | Enabled | no | 5.51M | 0 | 0 | 0 | 0 |
| `no` | Norwegian Bokmål | Enabled | no | 5.51M | 449 | 9 | 139 | 597 |
| `hy` | Armenian | Enabled | hy | 5.44M | 951 | 1 | 189 | 1,141 |
| `ka` | Georgian | Enabled | ka | 4.41M | 1,176 | 0 | 265 | 1,441 |
| `bs` | Bosnian | Enabled | bs | 3.76M | 1,335 | 0 | 265 | 1,600 |
| `kab` | Kabyle | Enabled | kab | 3.67M | 350 | 7 | 149 | 506 |
| `tt` | Tatar | Enabled | tt | 3.38M | 985 | 1 | 265 | 1,251 |
| `gl` | Galician | Enabled | gl | 3.32M | 0 | 0 | 0 | 0 |
| `be` | Belarusian | Enabled | be | 3.05M | 0 | 0 | 0 | 0 |
| `lt` | Lithuanian | Enabled | lt | 2.41M | 228 | 2 | 123 | 353 |
| `oc` | Occitan | Enabled | oc | 2.06M | 695 | 7 | 174 | 876 |
| `sl` | Slovenian | Enabled | sl | 1.97M | 176 | 6 | 128 | 310 |
| `sco` | Scots | Enabled | sco | 1.71M | 918 | 81 | 265 | 1,264 |
| `mk` | Macedonian | Enabled | mk | 1.61M | 1,154 | 0 | 265 | 1,419 |
| `ga` | Irish | Enabled | ga | 1.25M | 0 | 0 | 0 | 0 |
| `lv` | Latvian | Enabled | lv | 1.1M | 411 | 5 | 133 | 549 |
| `sc` | Sardinian | Enabled | sc | 1.04M | 691 | 2 | 265 | 958 |
| `eu` | Basque | Enabled | eu | 1.03M | 0 | 0 | 0 | 0 |
| `cy` | Welsh | Enabled | cy | 921K | 0 | 0 | 0 | 0 |
| `et` | Estonian | Enabled | et | 854K | 0 | 0 | 0 | 0 |
| `fy` | Western Frisian | Enabled | fy | 764K | 522 | 16 | 140 | 678 |
| `ast` | Asturian | Enabled | ast | 615K | 845 | 4 | 182 | 1,031 |
| `br` | Breton | Enabled | br | 568K | 602 | 8 | 157 | 767 |
| `szl` | Silesian | Enabled | szl | 504K | 1,297 | 1 | 265 | 1,563 |
| `ry` | Rusyn | Catalog only | rue | 428K | 1,252 | 1 | 265 | 1,518 |
| `is` | Icelandic | Enabled | is | 364K | 0 | 0 | 0 | 0 |
| `co` | Corsican | Enabled | co | 164K | 1,071 | 5 | 203 | 1,279 |
| `lad` | Ladino | Catalog only | lad | 122K | 504 | 10 | 265 | 779 |
| `gd` | Scottish Gaelic | Enabled | gd | 75.3K | 0 | 0 | 0 | 0 |
| `fo` | Faroese | Enabled | fo | 73K | 227 | 6 | 119 | 352 |
| `an` | Aragonese | Enabled | an | 24.6K | 919 | 4 | 265 | 1,188 |
| `kw` | Cornish | Enabled | kw | 1.99K | 1,073 | 2 | 265 | 1,340 |
| `eo` | Esperanto | Enabled | eo | — | 3 | 9 | 117 | 129 |
| `ia` | Interlingua | Enabled | ia | — | 334 | 30 | 127 | 491 |
| `ie` | Interlingue | Enabled | ie | — | 743 | 30 | 265 | 1,038 |
| `io` | Ido | Enabled | io | — | 400 | 7 | 129 | 536 |
| `la` | Latin | Enabled | la | — | 1,029 | 1 | 265 | 1,295 |
| `sa` | Sanskrit | Enabled | sa | — | 952 | 0 | 265 | 1,217 |
| `tlh` | Klingon | Catalog only (empty) | tlh | — | 1,394 | 0 | 265 | 1,659 |
| `tok` | Toki Pona | Catalog only | tok | — | 833 | 6 | 265 | 1,104 |

Regenerate from the repository root with `node scripts/v47-locale-report.mjs --output ops/V47_LOCALE_REPORT.md`. Add `--upstream-only` for just Mastodon-enabled frontend catalogs. Omit `--output` to print the table.
