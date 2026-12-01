import { useState, useEffect } from 'react'
import { EMPTY_CART_ADDRESS, useCart } from '../../context/CartContext'
import { useStorefront } from '../../context/StorefrontContext'
import { useAddresses } from '../../context/AddressContext'
import { isValidUkPostcode, normalisePostcode } from '../../utils/format'
import { lookupPostcodeAddresses } from '../../api/storefront'

function Bike() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="5.5" cy="17" r="3" />
      <circle cx="18.5" cy="17" r="3" />
      <path d="M6 17 10 7h3.5l3 10M8 12h6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Home() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="m3 10.5 9-7.5 9 7.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.5 9.5V20h13V9.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function OrderTypeCard() {
  const { profile } = useStorefront()
  const { mode, setMode, address, updateAddress, setAddress } = useCart()
  const { addresses } = useAddresses()

  const [searchPostcode, setSearchPostcode] = useState(address.postcode || '')
  const [addressList, setAddressList] = useState([])
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [selectedAddrIndex, setSelectedAddrIndex] = useState('')
  const [filterText, setFilterText] = useState('')
  const [manualMode, setManualMode] = useState(false)

  // Keep searchPostcode in sync with cart postcode if populated
  useEffect(() => {
    if (address.postcode && !searchPostcode) {
      setSearchPostcode(address.postcode)
    }
  }, [address.postcode, searchPostcode])

  const handleSearchAddress = async () => {
    const pc = normalisePostcode(searchPostcode)
    if (!pc) {
      setSearchError('Please enter a postcode')
      return
    }
    if (!isValidUkPostcode(pc)) {
      setSearchError('Please enter a valid UK postcode (e.g. G41 3YN)')
      return
    }

    setIsSearching(true)
    setSearchError('')
    setAddressList([])
    setSelectedAddrIndex('')
    setFilterText('')

    try {
      const res = await lookupPostcodeAddresses(pc)
      if (res?.deliverable === false) {
        setSearchError('Sorry, delivery is not available to this postcode')
        return
      }

      const list = Array.isArray(res?.addresses) ? res.addresses : []
      if (list.length > 0) {
        setAddressList(list)
        setManualMode(false)
        updateAddress('postcode', pc)
      } else {
        setSearchError('No addresses found. You can enter your address manually below.')
        setManualMode(true)
        updateAddress('postcode', pc)
      }
    } catch {
      setSearchError('Address lookup service unavailable. You can enter manually below.')
      setManualMode(true)
      updateAddress('postcode', pc)
    } finally {
      setIsSearching(false)
    }
  }

  const formatAddressLabel = (item) => {
    if (typeof item === 'string') return item.replace(/, ,/g, ',').trim()
    if (item && typeof item === 'object') {
      const line1 = item.line_1 || ''
      const line2 = item.line_2 || ''
      const town = item.post_town || item.town_or_city || ''
      const parts = [line1, line2, town].filter(Boolean)
      if (parts.length > 0) return parts.join(', ')
      const premise = item.premise || ''
      const street = item.thoroughfare || ''
      return [premise, street, town].filter(Boolean).join(' ')
    }
    return 'Address'
  }

  const handleSelectAddress = (event) => {
    const idx = event.target.value
    setSelectedAddrIndex(idx)
    if (idx === '') return

    const item = addressList[Number(idx)]
    if (!item) return

    let house = ''
    let road = ''
    let town = ''

    if (typeof item === 'object') {
      const flatOrSub = item.sub_building_name || ''
      const numOrBldg = item.building_number || item.building_name || ''
      const premise = item.premise || ''
      const thoroughfare = item.thoroughfare || ''

      house = flatOrSub
        ? `${flatOrSub}${numOrBldg ? ', ' + numOrBldg : ''}`
        : (premise || numOrBldg || item.line_1 || '')
      road = thoroughfare || (item.line_2 && item.line_2 !== (item.post_town || item.town_or_city) ? item.line_2 : item.line_1 || '')
      town = item.post_town || item.town_or_city || ''
    } else if (typeof item === 'string') {
      const parts = item.split(',').map((s) => s.trim()).filter(Boolean)
      house = parts[0] || ''
      road = parts[1] || ''
      town = parts[2] || parts[parts.length - 2] || ''
    }

    setAddress({
      ...address,
      house,
      road,
      town,
      postcode: normalisePostcode(item.postcode || searchPostcode || address.postcode)
    })
  }

  const useSaved = () => {
    const saved = addresses[0]
    if (!saved) return
    setAddress({
      ...EMPTY_CART_ADDRESS,
      house: saved.house || '',
      floor: saved.floor || '',
      road: saved.road || '',
      town: saved.address || '',
      postcode: saved.postcode || ''
    })
    setSearchPostcode(saved.postcode || '')
    setManualMode(true)
  }

  const filteredAddresses = addressList.filter((item) => {
    if (!filterText.trim()) return true
    return formatAddressLabel(item).toLowerCase().includes(filterText.toLowerCase().trim())
  })

  return (
    <section className="card">
      <h2 className="card__title">Order type</h2>

      <div className="mode-tabs" style={{ marginTop: 16 }}>
        <button
          type="button"
          className={`mode-tab${mode === 'delivery' ? ' is-active' : ''}`}
          onClick={() => setMode('delivery')}
        >
          <Bike />
          <b>Delivery</b>
          <small>35–45 min</small>
        </button>
        <button
          type="button"
          className={`mode-tab${mode === 'collection' ? ' is-active' : ''}`}
          onClick={() => setMode('collection')}
        >
          <Home />
          <b>Collection</b>
          <small>20–25 min</small>
        </button>
      </div>

      {mode === 'delivery' ? (
        <>
          {/* Postcode lookup block */}
          <div className="field" style={{ marginTop: 16 }}>
            <label htmlFor="co-find-pc">Postcode *</label>
            <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
              <input
                id="co-find-pc"
                type="text"
                placeholder="e.g. G3 8UF"
                autoComplete="postal-code"
                value={searchPostcode}
                onChange={(e) => {
                  setSearchPostcode(e.target.value)
                  setSearchError('')
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleSearchAddress()
                  }
                }}
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="btn btn--primary"
                disabled={isSearching || !searchPostcode.trim()}
                onClick={handleSearchAddress}
                style={{ minWidth: 120 }}
              >
                {isSearching ? 'Finding…' : 'Find Address'}
              </button>
            </div>
          </div>

          {searchError && (
            <div style={{ marginTop: 8, color: 'var(--danger, #b42318)', fontSize: '13px' }}>
              {searchError}
            </div>
          )}

          {/* Address dropdown selection with live filter */}
          {addressList.length > 0 && (
            <div className="field" style={{ marginTop: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <label htmlFor="co-address-select">
                  Select your address ({addressList.length} found) *
                </label>
                {filterText && (
                  <small style={{ color: 'var(--ink-3, #7c848b)', fontSize: '12px' }}>
                    Showing {filteredAddresses.length} of {addressList.length}
                  </small>
                )}
              </div>

              {/* Quick filter input if there are multiple addresses */}
              {addressList.length > 3 && (
                <div style={{ marginTop: 4, marginBottom: 6 }}>
                  <input
                    type="text"
                    placeholder="Type flat or door number to filter (e.g. 640 or 0/1)..."
                    value={filterText}
                    onChange={(e) => setFilterText(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      fontSize: '13px',
                      borderRadius: '6px',
                      border: '1px solid var(--line-2, #d8d0c5)',
                      background: 'var(--canvas, #fbf9f6)'
                    }}
                  />
                </div>
              )}

              <select
                id="co-address-select"
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1.5px solid var(--brand, #0e3b2e)',
                  fontSize: '14px',
                  marginTop: '2px',
                  background: '#fff'
                }}
                value={selectedAddrIndex}
                onChange={handleSelectAddress}
              >
                <option value="">
                  {filteredAddresses.length > 0
                    ? `-- Choose your flat / door number (${filteredAddresses.length} available) --`
                    : '-- No matching address found --'}
                </option>
                {filteredAddresses.map((addr) => {
                  const origIdx = addressList.indexOf(addr)
                  return (
                    <option key={origIdx} value={origIdx}>
                      {formatAddressLabel(addr)}
                    </option>
                  )
                })}
              </select>

              {filteredAddresses.length === 0 && filterText && (
                <div style={{ marginTop: 6, fontSize: '12.5px', color: 'var(--warn, #b54708)' }}>
                  No address matches "{filterText}".{' '}
                  <button
                    type="button"
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#2563eb',
                      cursor: 'pointer',
                      textDecoration: 'underline'
                    }}
                    onClick={() => setFilterText('')}
                  >
                    Clear filter
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Confirmed selection badge */}
          {address.house && address.road && !manualMode && (
            <div
              style={{
                marginTop: 12,
                padding: '10px 14px',
                background: 'var(--brand-wash, #eef3f0)',
                border: '1px solid var(--line-2, #d8d0c5)',
                borderRadius: '8px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}
            >
              <div>
                <small style={{ color: 'var(--brand-2, #17614a)', fontWeight: 600 }}>Delivering to:</small>
                <div style={{ fontWeight: 600, fontSize: '14px', marginTop: 2 }}>
                  {[address.house, address.road, address.town, address.postcode].filter(Boolean).join(', ')}
                </div>
              </div>
              <button
                type="button"
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--accent, #c2691a)',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: 600,
                  textDecoration: 'underline'
                }}
                onClick={() => setManualMode(true)}
              >
                Edit
              </button>
            </div>
          )}

          {/* Manual entry fallback */}
          {manualMode && (
            <div style={{ marginTop: 14 }}>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="co-house">House / flat *</label>
                  <input
                    id="co-house"
                    required
                    placeholder="House or flat number"
                    value={address.house}
                    onChange={(e) => updateAddress('house', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="co-floor">Floor / apartment</label>
                  <input
                    id="co-floor"
                    placeholder="Optional"
                    value={address.floor}
                    onChange={(e) => updateAddress('floor', e.target.value)}
                  />
                </div>
              </div>

              <div className="field" style={{ marginTop: 12 }}>
                <label htmlFor="co-road">Street *</label>
                <input
                  id="co-road"
                  required
                  placeholder="e.g. Minerva Street"
                  value={address.road}
                  onChange={(e) => updateAddress('road', e.target.value)}
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="co-town">Town / city *</label>
                  <input
                    id="co-town"
                    required
                    placeholder="e.g. Glasgow"
                    value={address.town}
                    onChange={(e) => updateAddress('town', e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="co-postcode">Postcode *</label>
                  <input
                    id="co-postcode"
                    required
                    placeholder="e.g. G3 8UF"
                    value={address.postcode}
                    onChange={(e) => {
                      updateAddress('postcode', e.target.value)
                      setSearchPostcode(e.target.value)
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          <div style={{ marginTop: 8 }}>
            <button
              type="button"
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--ink-3, #7c848b)',
                fontSize: '12.5px',
                textDecoration: 'underline',
                cursor: 'pointer',
                padding: '4px 0'
              }}
              onClick={() => setManualMode(!manualMode)}
            >
              {manualMode ? 'Use postcode address search' : "Can't find your address? Enter manually"}
            </button>
          </div>

          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="co-company">Company name</label>
            <input
              id="co-company"
              placeholder="Company Ltd"
              value={address.company}
              onChange={(e) => updateAddress('company', e.target.value)}
            />
          </div>

          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="co-instructions">Order instructions</label>
            <textarea
              id="co-instructions"
              rows={3}
              maxLength={500}
              placeholder="eg. Entrance through large dark gate…"
              value={address.instructions}
              onChange={(e) => updateAddress('instructions', e.target.value)}
            />
            <div className="field-count">{address.instructions.length} / 500</div>
          </div>

          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="co-delivery-notes">Delivery notes</label>
            <textarea
              id="co-delivery-notes"
              rows={3}
              maxLength={500}
              placeholder="Any additional notes for the delivery driver…"
              value={address.deliveryNotes}
              onChange={(e) => updateAddress('deliveryNotes', e.target.value)}
            />
            <div className="field-count">{address.deliveryNotes.length} / 500</div>
          </div>

          {addresses.length > 0 ? (
            <button type="button" className="btn btn--ghost btn--sm" style={{ marginTop: 14 }} onClick={useSaved}>
              Use saved address
            </button>
          ) : null}
        </>
      ) : (
        <div className="info-box" style={{ marginTop: 14 }}>
          <b>Collection address</b>
          <p>{profile.address.full}</p>
          <small>Please bring your order confirmation when collecting.</small>
        </div>
      )}
    </section>
  )
}
