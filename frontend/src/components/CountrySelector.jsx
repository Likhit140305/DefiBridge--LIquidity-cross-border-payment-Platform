const COUNTRIES = [
  { name: 'India',       currency: 'INR', token: 'INRc', flag: '🇮🇳' },
  { name: 'USA',         currency: 'USD', token: 'USDc', flag: '🇺🇸' },
  { name: 'UK',          currency: 'GBP', token: 'GBPc', flag: '🇬🇧' },
  { name: 'Germany',     currency: 'EUR', token: 'EURc', flag: '🇩🇪' },
  { name: 'Switzerland', currency: 'CHF', token: 'CHFc', flag: '🇨🇭' },
  { name: 'Australia',   currency: 'AUD', token: 'AUDc', flag: '🇦🇺' },
  { name: 'New Zealand', currency: 'NZD', token: 'NZDc', flag: '🇳🇿' },
  { name: 'Singapore',   currency: 'SGD', token: 'SGDc', flag: '🇸🇬' },
  { name: 'Malaysia',    currency: 'MYR', token: 'MYRc', flag: '🇲🇾' },
]

export { COUNTRIES }

export default function CountrySelector({ label, value, onChange, exclude }) {
  const options = exclude ? COUNTRIES.filter(c => c.name !== exclude) : COUNTRIES
  const selected = COUNTRIES.find(c => c.name === value)

  return (
    <div className="space-y-1.5">
      {label && <label className="text-sm text-gray-400 font-medium">{label}</label>}
      <div className="relative">
        <select
          className="select-field pl-10 pr-8"
          value={value || ''}
          onChange={e => onChange(COUNTRIES.find(c => c.name === e.target.value))}
        >
          <option value="" disabled>Select country...</option>
          {options.map(c => (
            <option key={c.name} value={c.name}>
              {c.flag} {c.name} ({c.currency})
            </option>
          ))}
        </select>
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-lg pointer-events-none">
          {selected?.flag || '🌍'}
        </span>
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none text-xs">▼</span>
      </div>
      {selected && (
        <p className="text-xs text-gray-500">
          Token: <span className="tag">{selected.token}</span>
        </p>
      )}
    </div>
  )
}
