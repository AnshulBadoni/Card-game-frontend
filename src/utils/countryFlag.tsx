import React from "react";

const NATIONALITY_MAP: Record<string, string> = {
  // North & Central America / Caribbean
  american: "US",
  "united states": "US",
  usa: "US",
  "u.s.": "US",
  canadian: "CA",
  canada: "CA",
  mexican: "MX",
  mexico: "MX",
  cuban: "CU",
  cuba: "CU",
  "puerto rican": "PR",
  "puerto rico": "PR",
  dominican: "DO",
  "dominican republic": "DO",
  jamaican: "JM",
  jamaica: "JM",
  "costa rican": "CR",
  "costa rica": "CR",
  panamanian: "PA",
  panama: "PA",
  // South America
  brazilian: "BR",
  brazil: "BR",
  colombian: "CO",
  colombia: "CO",
  argentinian: "AR",
  argentine: "AR",
  argentina: "AR",
  venezuelan: "VE",
  venezuela: "VE",
  chilean: "CL",
  chile: "CL",
  peruvian: "PE",
  peru: "PE",
  ecuadorian: "EC",
  ecuador: "EC",
  uruguayan: "UY",
  uruguay: "UY",
  paraguayan: "PY",
  paraguay: "PY",
  // UK & Western / Northern / Southern Europe
  british: "GB",
  uk: "GB",
  "united kingdom": "GB",
  english: "GB",
  england: "GB",
  scottish: "GB",
  scotland: "GB",
  welsh: "GB",
  wales: "GB",
  irish: "IE",
  ireland: "IE",
  french: "FR",
  france: "FR",
  spanish: "ES",
  spain: "ES",
  portuguese: "PT",
  portugal: "PT",
  italian: "IT",
  italy: "IT",
  german: "DE",
  germany: "DE",
  dutch: "NL",
  netherlands: "NL",
  holland: "NL",
  belgian: "BE",
  belgium: "BE",
  swiss: "CH",
  switzerland: "CH",
  austrian: "AT",
  austria: "AT",
  swedish: "SE",
  sweden: "SE",
  norwegian: "NO",
  norway: "NO",
  danish: "DK",
  denmark: "DK",
  finnish: "FI",
  finland: "FI",
  icelandic: "IS",
  iceland: "IS",
  greek: "GR",
  greece: "GR",
  // Central & Eastern Europe
  czech: "CZ",
  "czech republic": "CZ",
  czechia: "CZ",
  slovak: "SK",
  slovakia: "SK",
  polish: "PL",
  poland: "PL",
  hungarian: "HU",
  hungary: "HU",
  romanian: "RO",
  romania: "RO",
  russian: "RU",
  russia: "RU",
  ukrainian: "UA",
  ukraine: "UA",
  belarusian: "BY",
  belarus: "BY",
  moldovan: "MD",
  moldova: "MD",
  bulgarian: "BG",
  bulgaria: "BG",
  serbian: "RS",
  serbia: "RS",
  croatian: "HR",
  croatia: "HR",
  slovenian: "SI",
  slovenia: "SI",
  bosnian: "BA",
  bosnia: "BA",
  albanian: "AL",
  albania: "AL",
  estonian: "EE",
  estonia: "EE",
  latvian: "LV",
  latvia: "LV",
  lithuanian: "LT",
  lithuania: "LT",
  georgian: "GE",
  georgia: "GE",
  armenian: "AM",
  armenia: "AM",
  // Oceania
  australian: "AU",
  australia: "AU",
  "new zealander": "NZ",
  "new zealand": "NZ",
  // Asia & Middle East
  japanese: "JP",
  japan: "JP",
  chinese: "CN",
  china: "CN",
  korean: "KR",
  "south korean": "KR",
  "south korea": "KR",
  taiwanese: "TW",
  taiwan: "TW",
  thai: "TH",
  thailand: "TH",
  vietnamese: "VN",
  vietnam: "VN",
  filipino: "PH",
  filipina: "PH",
  philippine: "PH",
  philippines: "PH",
  indonesian: "ID",
  indonesia: "ID",
  malaysian: "MY",
  malaysia: "MY",
  singaporean: "SG",
  singapore: "SG",
  indian: "IN",
  india: "IN",
  pakistani: "PK",
  pakistan: "PK",
  turkish: "TR",
  turkey: "TR",
  israeli: "IL",
  israel: "IL",
  lebanese: "LB",
  lebanon: "LB",
  iranian: "IR",
  iran: "IR",
  // Africa
  "south african": "ZA",
  "south africa": "ZA",
  egyptian: "EG",
  egypt: "EG",
  moroccan: "MA",
  morocco: "MA",
  nigerian: "NG",
  nigeria: "NG",
  kenyan: "KE",
  kenya: "KE",
};

/**
 * Resolves a nationality or country name (or 2-letter ISO code) to a 2-letter ISO 3166-1 alpha-2 code.
 * Returns null if unknown so callers can preserve existing codes while typing.
 */
export function nationalityToCountryCode(
  nationality?: string | null
): string | null {
  if (!nationality) return null;
  const trimmed = nationality.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (NATIONALITY_MAP[lower]) return NATIONALITY_MAP[lower];

  if (/^[a-z]{2}$/i.test(trimmed)) {
    const upper = trimmed.toUpperCase();
    return upper === "UK" ? "GB" : upper;
  }

  for (const [key, code] of Object.entries(NATIONALITY_MAP)) {
    if (key.length >= 4 && lower.includes(key)) {
      return code;
    }
  }
  return null;
}

/**
 * Converts a 2-letter ISO code into a flag emoji fallback string.
 */
export function countryToFlag(code?: string | null): string {
  if (!code) return "🏳️";
  const raw = code.trim().toUpperCase();
  const clean = raw === "UK" ? "GB" : raw;
  if (clean.length !== 2 || !/^[A-Z]{2}$/.test(clean)) return clean;
  const codePoints = [...clean].map((c) => 127397 + c.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

/**
 * Renders a crisp real country flag image via flagcdn.com (works on Windows/macOS/mobile)
 * with graceful fallback to the 2-letter code.
 */
export const CountryFlag: React.FC<{
  code?: string | null;
  className?: string;
}> = ({
  code,
  className = "w-5 h-3.5 rounded-[2px] object-cover shrink-0",
}) => {
  const raw = (code ?? "").trim().toLowerCase();
  const clean = raw === "uk" ? "gb" : raw;
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [clean]);

  if (!clean || clean.length !== 2 || failed) {
    return (
      <span className="text-[10px] font-bold uppercase text-white">
        {code || "US"}
      </span>
    );
  }

  return (
    <img
      src={`https://flagcdn.com/w40/${clean}.png`}
      alt={clean.toUpperCase()}
      data-safe="true"
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
