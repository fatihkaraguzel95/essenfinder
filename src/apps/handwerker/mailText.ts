/** Teklif isteme e-postası (Almanca, firmalara gönderilir). */
export interface MailFields {
  area: string;
  place: string;
  name: string;
  phone: string;
}

export const DEFAULT_FIELDS: MailFields = { area: '60', place: 'Wolfsburg', name: 'Taha', phone: '' };

export function mailSubject(f: MailFields): string {
  return `Anfrage Kostenvoranschlag: Fliesen- und Laminatarbeiten (ca. ${f.area || '…'} m²) in ${f.place || 'Wolfsburg'}`;
}

export function mailBody(f: MailFields): string {
  const area = f.area.trim() || '…';
  const place = f.place.trim() || 'Wolfsburg';
  const sign = [f.name.trim(), f.phone.trim() && `Tel.: ${f.phone.trim()}`].filter(Boolean).join('\n');
  return `Sehr geehrte Damen und Herren,

für unser Wohnhaus in ${place} suche ich einen Fachbetrieb für neue Bodenbeläge. Es geht um insgesamt ca. ${area} m² in folgenden Räumen:

- Küche
- Flur
- Wohnzimmer
- Gäste-WC

Geplant sind Fliesen (Feinsteinzeug) und Laminat. Die genaue Aufteilung stimme ich gern mit Ihnen ab, zum Beispiel Fliesen in Küche, Flur und Gäste-WC sowie Laminat im Wohnzimmer.

Könnten Sie mir bitte einen ungefähren Kostenvoranschlag für Material und Verlegung zusenden? Hilfreich wären vor allem:

- Preis pro m² für Fliesen und für Laminat, jeweils inklusive Verlegung
- gegebenenfalls Kosten für das Entfernen des alten Belags und die Vorbereitung des Untergrunds
- Kosten für Sockelleisten und Übergangsprofile
- Ihr frühestmöglicher Ausführungstermin

Gern vereinbare ich auch einen Besichtigungstermin vor Ort.

Vielen Dank im Voraus und mit freundlichen Grüßen
${sign || '…'}`;
}

export function mailtoHref(to: string, subject: string, body: string): string {
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
