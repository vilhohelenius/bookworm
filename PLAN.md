# Lukumato: toteutussuunnitelma

> **Hyväksytty 2026-12-30.** Nimi: **Lukumato** (repo `bookworm`, README englanniksi). Arvosana 0–10 puolen pisteen tarkkuudella. Käyttöliittymä suomeksi. Ikoni: söpö mato lukulaseilla, iPhonen kotinäyttöön lisättävä (apple-touch-icon + manifest).
>
> **Toteutuksessa muuttui:** hostaus on Cloudflare Workers (static assets) Pagesin sijaan, koska SvelteKitin Cloudflare-adapteri tukee nykyään vain Workersia. Osoite: https://lukumato.vilho-helenius.workers.dev. GitHub-pushit deployaa Workers Builds.

Sovellus luettujen kirjojen ja lukulistan seurantaan. Mobiili edellä, toimii myös työpöydällä. Data tallentuu Cloudflare D1:een, joten sama kirjasto näkyy kaikilla laitteilla.

---

## 1. Nimiehdotukset

| Nimi | Ajatus |
|---|---|
| **Koirankorva** | Sivun kulmaan taitettu merkki. Lämmin ja vähän hassu nimi, ja maskotiksi sopii piirretty koira. Oma suosikkini. |
| **Lukunurkka** | Rauhallinen ja kodikas, hyvin "söpö grafiikka" -henkinen. |
| **Kirjatoukka** | Bookwormin suora käännös. Toukka sopii maskotiksi. |
| **Hylly** | Lyhyt ja selkeä, toimii myös domainina. |
| **Kirjanmerkki** | Kuvaa sitä, mitä sovellus tekee, mutta on vähän geneerinen. |
| **Lukupesä** | Pehmeä ja pastellinen, oma pesä kirjoille. |
| **Marginaali** | Kommentit ja arviot kirjoitetaan marginaaliin. |
| **Dog-ear** / **Nook** | Jos haluat englanninkielisen nimen. |

Työnimenä pysyy `bookworm`, kunnes valitset nimen. Nimi on yhdessä paikassa (`src/lib/app.ts`), joten vaihtaminen on helppoa.

---

## 2. Teknologia

| Osa | Valinta | Miksi |
|---|---|---|
| Frontend + API | **SvelteKit** + `@sveltejs/adapter-cloudflare` | Yksi projekti sekä käyttöliittymälle että API:lle, ja se toimii suoraan Pagesissa. Bundlet ovat pieniä ja koodi selkeää. |
| Tietokanta | **Cloudflare D1** (SQLite) | Annettu vaatimus. Skeema hallitaan `wrangler d1 migrations` -komennolla. |
| Hostaus | **Cloudflare Pages**, kytketty GitHubiin | Jokainen push mainiin deployaa automaattisesti, ja PR:t saavat esikatselulinkin. |
| Kirjautuminen | **Cloudflare Access** (Zero Trust, ilmainen ≤50 käyttäjää) | Kirjautuminen sähköpostiin tulevalla koodilla (tai Googlella). Salasanoja ei tallenneta, eikä sovellukseen tarvitse kirjoittaa omaa auth-koodia. Sovellus lukee käyttäjän Accessin JWT:stä ja varmentaa sen jokaisessa API-kutsussa. |
| Tyylit | Tavallinen CSS + CSS-muuttujat | Teema on yhdessä tiedostossa, eikä Tailwindia tarvita. |
| Kaaviot | CSS/SVG käsin | Tilastosivun pylväät ja donitsit ovat muutaman rivin juttuja, joten kaaviokirjastoa ei tarvita. |
| Kansikuvat ja haku | **Open Library API** + **Finna API** | Molemmat ovat ilmaisia, eikä niihin tarvita avainta. Finna löytää suomenkieliset kirjat, joita Open Libraryssä usein ei ole. |
| Kuvitus | Itse piirretyt inline-SVG:t | Piirrostyyli pysyy yhtenäisenä, eikä lisenssiongelmia tule. |

Repo on julkinen: `github.com/vilhohelenius/bookworm`. Repoon ei tule salaisuuksia. D1:n tunnisteet ja Accessin asetukset ovat Cloudflaren puolella, ja `wrangler.toml`:ssa on vain binding-nimet ja database_id, joka ei ole salainen.

---

## 3. Tietomalli (D1)

Yksi päätaulu riittää. Sarja ja genre ovat kenttiä, eivät omia taulujaan.

```sql
CREATE TABLE books (
  id           INTEGER PRIMARY KEY,
  user_email   TEXT    NOT NULL,              -- Accessin JWT:stä
  title        TEXT    NOT NULL,
  author       TEXT    NOT NULL,
  genre        TEXT,                          -- valitaan listasta (ks. 3.1)
  pages        INTEGER CHECK (pages > 0),
  cover_url    TEXT,
  isbn         TEXT,
  series       TEXT,                          -- esim. "Muumit"
  series_no    REAL,                          -- 1, 2, 2.5 (novellit väliosina)
  status       TEXT    NOT NULL DEFAULT 'tbr'
               CHECK (status IN ('tbr','reading','read','dnf')),
  started_on   TEXT,                          -- 'YYYY-MM-DD', valinnainen
  finished_on  TEXT,                          -- 'YYYY-MM-DD', valinnainen
  read_year    INTEGER,                       -- pakollinen, jos luettu ilman päivämäärää
  rating       REAL    CHECK (rating BETWEEN 0 AND 10 AND rating*2 = CAST(rating*2 AS INTEGER)),  -- 0–10, 0.5 välein
  review       TEXT,                          -- arvio / lyhyet kommentit
  created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX books_user_status ON books(user_email, status);
CREATE INDEX books_user_year   ON books(user_email, read_year);
```

**Päivämääräsääntö:** jos `finished_on` on annettu, `read_year` lasketaan siitä automaattisesti. Vanhoille kirjoille riittää pelkkä vuosi. Kaikki vuosittaiset tilastot lasketaan `read_year`-kentästä, joten molemmat tavat näkyvät tilastoissa samalla tavalla.

**Tilat:** `tbr` = lukulistalla, `reading` = kesken, `read` = luettu, `dnf` = jäi kesken. DNF:n voi poistaa, jos sitä ei tarvita.

**Uudelleenluku:** kirja lisätään uudelleen omaksi rivikseen, ja se näkyy tilastoissa sen vuoden kohdalla. Erillinen `reads`-taulu tehdään vasta, jos tämä alkaa haitata.

### 3.1 Genret

Kiinteä lista koodissa, ja jokaisella genrellä on oma piirroskuvansa ja korostusvärinsä:

Romaani/kaunokirjallisuus · Dekkari & jännitys · Fantasia · Scifi · Romantiikka · Kauhu · Historiallinen · Elämäkerta & muistelmat · Tietokirja · Self-help · Runous · Sarjakuva · Nuoret & lapset · Muu

Genre on tekstikenttä, joten listan voi muuttaa myöhemmin ilman migraatiota.

---

## 4. Näkymät

Alanavigaatio mobiilissa ja sivupalkki työpöydällä: **Koti · Lukulista · Luetut · Tilastot · + Lisää**

### 4.1 Koti
- Tervehdys ja piirroskuva, joka vaihtuu vuodenajan mukaan.
- "Nyt luen" -kortit: kansi ja painike *Merkitse luetuksi*, joka avaa arvostelun.
- Tämän vuoden edistyminen, esim. "12 kirjaa vuonna 2026", ja pieni kuukausipylväikkö.
- Lukulistalta 3 seuraavaa.

### 4.2 Lukulista (TBR)
- Ruudukko kansikuvista. Jos kantta ei ole, näytetään genren piirroskuva pastellipohjalla.
- Sarjat ryhmitellään yhteen järjestyksessä ("Muumit #3"), ja ryhmässä näkyy merkintä *seuraava sarjassa*.
- Suodatus genren mukaan, järjestys lisäysajan, kirjailijan tai sivumäärän mukaan.
- Pyyhkäisy tai painike: *Aloita lukeminen* (asettaa `started_on` = tänään).

### 4.3 Luetut
- Lista tai ruudukko kaikista luetuista kirjoista.
- **Suodattimet:** kirjailija, genre, arvosana (≥ n tähteä), lukuvuosi, sarja. Tekstihaku nimestä ja kirjailijasta.
- **Järjestys:** lukupäivä, arvosana, nimi, kirjailija, sivumäärä.
- Suodattimet tallennetaan URL:iin (`?genre=fantasia&year=2025`), joten näkymän voi linkittää ja takaisin-painike toimii.
- Ryhmittely vuosittain, ja jokaisen vuoden otsikossa näkyy kirjamäärä.

### 4.4 Kirjan sivu
- Kansi, tiedot, sarja ("Osa 2 / sarjan muut kirjat →"), tähdet ja arvostelu.
- Muokkaus ja poisto, jonka sovellus pyytää vahvistamaan.

### 4.5 Lisää kirja
1. Hakukenttä, jossa kirjoitetaan nimi tai ISBN. Haku tehdään Open Librarystä ja Finnasta rinnakkain, ja tuloksissa näkyvät kannet.
2. Hakutuloksen valinta täyttää nimen, kirjailijan, sivumäärän, kannen ja sarjan, jos ne löytyvät.
3. Tiedot voi aina syöttää myös käsin.
4. Tila valitaan: lukulista, luen nyt tai luettu. Jos valitaan luettu, kysytään päivämäärät *tai* pelkkä vuosi, arvosana ja arvostelu.

### 4.6 Tilastot
- Vuosivalitsin (oletuksena kuluva vuosi) ja valinta "kaikki ajat".
- Isot luvut: luetut kirjat, sivut yhteensä, keskiarvosana, keskimääräinen lukuaika (vain kirjoille, joille on molemmat päivämäärät).
- Kirjat kuukausittain (pylväät) ja kirjat vuosittain koko historialta.
- Genrejakauma piirroskuvien kanssa.
- Eniten luetut kirjailijat, pisin ja lyhyin kirja, parhaiten arvioidut.
- Valinnainen vuositavoite, esim. "25 kirjaa vuonna 2027". Se tallennetaan pieneen `goals`-tauluun (user_email, year, target).

---

## 5. Ulkoasu

**Paletti** (murretut pastellit):

| Rooli | Väri |
|---|---|
| Tausta | `#FBF6EF` kerma |
| Pinta / kortit | `#FFFDF9` |
| Persikka (pääkorostus) | `#F4B99A` |
| Vaalea keltainen | `#F6E3A1` |
| Salvia | `#BFD3B8` |
| Laventeli | `#CFC4E3` |
| Pölyinen roosa | `#E9B8BE` |
| Teksti | `#4A3F3A` lämmin ruskeanharmaa |

Kontrasti tarkistetaan: teksti on aina tummaa vaalealla pohjalla, ja korostusvärit ovat pintoja, eivät tekstin värejä. Tumma teema lisätään myöhemmin, ja muuttujat tehdään valmiiksi niin, että sen lisääminen on helppoa.

**Typografia:** otsikoissa *Fraunces* (pehmeä serif) ja leipätekstissä *Nunito* (pyöreä sans). Molemmat ovat Google Fontsissa.

**Kuvitus:** yksinkertaisia viivapiirroksia SVG:nä, joissa on hieman epätasainen ja käsin piirretyn näköinen viiva ja pastelliset täytöt.
- Jokaiselle genrelle oma kuva: suurennuslasi (dekkari), lohikäärme (fantasia), raketti (scifi), sydän (romantiikka), haamu (kauhu), linna (historia), lehtiö (runous) jne.
- Lisäksi yleiskuvia: kirjapino, avoin kirja, kahvikuppi, lukulamppu, kissa kirjan päällä ja maskotti.
- Tyhjät näkymät eivät jää tyhjiksi: "Lukulista on tyhjä" ja kirjapinon piirros.
- Pieniä ilahduttavia hetkiä: kun kirjan merkitsee luetuksi, ruudulle leijailee konfettia ja kirjanmerkki, kun vuositavoite täyttyy, maskotti juhlii.

Kuvitukset piirrän itse SVG:nä ja hion niitä ensimmäisen version jälkeen palautteesi mukaan.

---

## 6. API (SvelteKitin `+server.ts`-reitit)

| Metodi | Polku | Kuvaus |
|---|---|---|
| GET | `/api/books?status=&genre=&author=&year=&minRating=&q=&sort=` | Lista, suodatus ja järjestys tehdään SQL:ssä |
| POST | `/api/books` | Uusi kirja |
| GET/PATCH/DELETE | `/api/books/:id` | Yksi kirja |
| GET | `/api/stats?year=` | Tilastot yhdellä kyselyllä per osio |
| GET | `/api/search?q=` | Välityspalvelu Open Libraryyn ja Finnaan (CORS ja tulosten yhdistäminen) |
| GET/PUT | `/api/goals/:year` | Vuositavoite |

Kaikki kyselyt rajataan `WHERE user_email = ?` -ehdolla, jonka arvo tulee varmennetusta JWT:stä. Syötteet validoidaan palvelimella, ja D1:n CHECK-rajoitteet toimivat viimeisenä varmistuksena.

---

## 7. Hakemistorakenne

```
bookworm/
├─ migrations/0001_init.sql
├─ src/
│  ├─ hooks.server.ts         # Access-JWT:n varmennus → locals.user
│  ├─ lib/
│  │  ├─ app.ts               # sovelluksen nimi, genret
│  │  ├─ db.ts                # kyselyt
│  │  ├─ search.ts            # Open Library + Finna
│  │  ├─ illustrations/*.svg
│  │  └─ components/          # BookCard, StarRating, Filters, BarChart
│  ├─ routes/                 # +page.svelte -näkymät ja api/
│  └─ app.css                 # teema
├─ static/manifest.webmanifest   # "lisää kotivalikkoon" (PWA)
├─ wrangler.toml
└─ README.md                  # käyttöönotto-ohjeet forkkaajille
```

---

## 8. Toteutusvaiheet

**Vaihe 0: Pohja**
- GitHub-repo, SvelteKit-projekti, D1-kanta ja ensimmäinen migraatio.
- Pages-projekti kytketään repoon, ja ensimmäinen deploy tehdään "hello world" -sivulla.
- Cloudflare Access sovelluksen eteen.

**Vaihe 1: Ydin (MVP)**
- Kirjan lisäys, muokkaus ja poisto käsin.
- Lukulista, Nyt luen ja Luetut suodattimineen ja järjestyksineen.
- Arvosana ja arvostelu, päivämäärät tai pelkkä vuosi.
- Perusteema ja responsiivinen layout.

**Vaihe 2: Haku ja kannet**
- Open Libraryn ja Finnan haku, kansikuvat ja automaattinen täyttö.
- Sarjojen ryhmittely.

**Vaihe 3: Tilastot**
- Tilastosivu, kaaviot ja vuositavoite.

**Vaihe 4: Söpöys**
- Kaikki piirroskuvat, tyhjät näkymät, animaatiot ja konfetti.
- PWA-manifesti ja ikoni.

**Myöhemmin, jos tarvetta:**
- Goodreads-CSV-tuonti vanhojen kirjojen massalisäykseen.
- Tumma teema.
- Vienti CSV:ksi.
- Tagit/useampi genre per kirja.

---

## 9. Oletukset, jotka voit korjata hyväksynnän yhteydessä

1. **Käyttäjät:** sovellus tehdään sinulle (ja mahdollisesti muutamalle läheiselle), ja jokaisella on oma kirjastonsa. Jos haluat avoimen rekisteröitymisen kenelle tahansa, tarvitaan oma auth Accessin tilalle.
2. **Arvosana:** 0–10, puolikkaat sallittuja.
3. **Kieli:** käyttöliittymä on suomeksi, koodi ja commitit englanniksi.
4. **Yksi genre per kirja.**
5. **DNF-tila** on mukana.
6. **Domain:** aluksi `<nimi>.pages.dev`. Oman domainin voi liittää myöhemmin.

## 10. Mitä tarvitsen sinulta toteutuksen aikana

- `wrangler login` (kerran, selaimessa): kirjoita promptiin `! npx wrangler login`.
- Cloudflare Access ja Pages–GitHub-kytkentä tehdään Cloudflaren dashboardissa. Annan tarkat klikkausohjeet, ja ne vievät noin 5 minuuttia.
- Muuten etenen itsenäisesti ja raportoin jokaisen vaiheen jälkeen.
