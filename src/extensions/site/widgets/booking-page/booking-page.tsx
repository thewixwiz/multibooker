import React, { type FC, useState, useEffect, useCallback } from 'react';
import ReactDOM from 'react-dom';
import reactToWebComponent from 'react-to-webcomponent';

interface Service {
  id: string;
  name: string;
  description: string;
}

interface DaySlot {
  date: string;
  scheduleId: string;
  sessionId?: string;
  startDate: string;
  endDate: string;
  spotsLeft?: number;
}

interface AvailabilityResponse {
  slotsByDate: Record<string, DaySlot[]>;
  unavailableDates: string[];
}

interface ContactDetails {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
}

interface BookAndCheckoutResponse {
  checkoutUrl: string;
  bookingIds: string[];
  remainingRanges?: Array<{ startDate: string; endDate: string }>;
  unavailableDatesInRange?: string[];
}

interface MultibookerConfig {
  serviceIds: string[];
  allowPartialDateBooking: boolean;
  showRemainingCapacity: boolean;
}

interface BookingPageWidgetProps {
  displayName?: string;
  apiBaseUrl?: string;
}

function formatDate(d: string): string {
  return new Date(d + 'T12:00:00').toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

const defaultStyles = {
  container: {
    fontFamily: 'inherit',
    fontSize: '16px',
    padding: '20px',
    maxWidth: '480px',
    margin: '0 auto',
    boxSizing: 'border-box' as const,
  },
  title: { margin: '0 0 16px', fontWeight: 600 as const, fontSize: '1.25rem' },
  subtitle: { margin: '0 0 20px', color: '#555', fontSize: '0.9rem' },
  sectionTitle: { margin: '16px 0 8px', fontWeight: 600, fontSize: '1rem' },
  error: { color: '#c00', marginBottom: '12px', fontSize: '0.9rem' },
  success: { color: '#0a0', marginBottom: '12px', fontSize: '0.9rem' },
  label: { display: 'block', marginBottom: '4px', fontWeight: 500 },
  input: {
    width: '100%',
    padding: '8px 12px',
    marginBottom: '12px',
    boxSizing: 'border-box' as const,
    border: '1px solid #ccc',
    borderRadius: '4px',
  },
  button: {
    padding: '10px 20px',
    marginRight: '8px',
    marginTop: '8px',
    cursor: 'pointer' as const,
    border: '1px solid #333',
    borderRadius: '4px',
    backgroundColor: '#333',
    color: '#fff',
    fontSize: '1rem',
  },
  buttonSecondary: {
    padding: '8px 16px',
    marginRight: '8px',
    marginTop: '8px',
    cursor: 'pointer' as const,
    border: '1px solid #666',
    borderRadius: '4px',
    backgroundColor: 'transparent',
    color: '#333',
    fontSize: '0.9rem',
  },
  checkboxRow: { display: 'flex', alignItems: 'center', marginBottom: '8px' },
  checkbox: { marginRight: '8px', width: '18px', height: '18px' },
  placeholder: {
    padding: '24px',
    border: '2px dashed #ccc',
    borderRadius: '8px',
    textAlign: 'center' as const,
    color: '#666',
  },
};

const BookingPageWidget: FC<BookingPageWidgetProps> = ({
  displayName = 'Multi-day booking',
  apiBaseUrl = '',
}) => {
  const base = apiBaseUrl && apiBaseUrl.trim() ? apiBaseUrl.replace(/\/$/, '') : (typeof window !== 'undefined' ? window.location.origin : '');

  const [config, setConfig] = useState<MultibookerConfig | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(null);
  const [loadingAvailability, setLoadingAvailability] = useState<boolean>(false);
  const [selectedDates, setSelectedDates] = useState<Set<string>>(new Set());
  const [contact, setContact] = useState<ContactDetails>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
  });
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BookAndCheckoutResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const enabledServices = services.filter((s) => config?.serviceIds.includes(s.id));

  useEffect(() => {
    let cancelled = false;
    if (!base) {
      setLoadError('Set the App backend URL in the widget settings.');
      setLoading(false);
      return;
    }
    const load = async () => {
      try {
        const [configRes, servicesRes] = await Promise.all([
          fetch(`${base}/api/config`, { credentials: 'same-origin' }),
          fetch(`${base}/api/services`, { credentials: 'same-origin' }),
        ]);
        if (cancelled) return;
        if (configRes.ok) {
          const c = (await configRes.json()) as MultibookerConfig;
          setConfig(c);
        }
        if (servicesRes.ok) {
          const d = (await servicesRes.json()) as { services: Service[] };
          setServices(d.services ?? []);
        }
        if (!configRes.ok || !servicesRes.ok) {
          setLoadError('Could not load booking options. Check the App backend URL in widget settings.');
        }
      } catch {
        if (!cancelled) setLoadError('Could not connect to the booking service. Check the App backend URL in widget settings.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [base]);

  const fetchAvailability = useCallback(async () => {
    if (!base || !selectedServiceId || !startDate || !endDate || startDate > endDate) {
      setError('Select a service and a valid date range.');
      return;
    }
    setLoadingAvailability(true);
    setError(null);
    setAvailability(null);
    setSelectedDates(new Set());
    try {
      const res = await fetch(`${base}/api/availability`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          serviceId: selectedServiceId,
          startDate: startDate.slice(0, 10),
          endDate: endDate.slice(0, 10),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? 'Failed to load availability');
      setAvailability(data as AvailabilityResponse);
      setSelectedDates(new Set(Object.keys((data as AvailabilityResponse).slotsByDate)));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load availability');
    } finally {
      setLoadingAvailability(false);
    }
  }, [base, selectedServiceId, startDate, endDate]);

  const toggleDate = (date: string) => {
    setSelectedDates((prev) => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  };

  const selectAllAvailable = () => {
    if (availability) setSelectedDates(new Set(Object.keys(availability.slotsByDate)));
  };

  const buildSlots = (): Array<{ date: string; scheduleId: string; sessionId?: string; startDate: string; endDate: string }> => {
    if (!availability) return [];
    const slots: Array<{ date: string; scheduleId: string; sessionId?: string; startDate: string; endDate: string }> = [];
    const sorted = [...selectedDates].sort();
    for (const date of sorted) {
      const daySlots = availability.slotsByDate[date];
      if (daySlots?.[0]) {
        const s = daySlots[0];
        slots.push({
          date: s.date,
          scheduleId: s.scheduleId,
          sessionId: s.sessionId,
          startDate: s.startDate,
          endDate: s.endDate,
        });
      }
    }
    return slots;
  };

  const handleSubmit = async () => {
    const slots = buildSlots();
    if (slots.length === 0) {
      setError('Select at least one date to book.');
      return;
    }
    if (!contact.firstName?.trim() || !contact.lastName?.trim() || !contact.email?.trim()) {
      setError('First name, last name, and email are required.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(`${base}/api/book-and-checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          serviceId: selectedServiceId,
          slots,
          contactDetails: {
            firstName: contact.firstName.trim(),
            lastName: contact.lastName.trim(),
            email: contact.email.trim(),
            phone: contact.phone?.trim() || undefined,
          },
        }),
      });
      const data = (await res.json()) as BookAndCheckoutResponse | { error?: string };
      if (!res.ok) throw new Error((data as { error?: string }).error ?? 'Booking failed');
      const resultData = data as BookAndCheckoutResponse;
      setResult(resultData);
      if (resultData.checkoutUrl) {
        window.location.href = resultData.checkoutUrl;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Booking failed');
    } finally {
      setSubmitting(false);
    }
  };

  const availableDates = availability ? Object.keys(availability.slotsByDate).sort() : [];

  if (loading) {
    return (
      <div style={defaultStyles.container}>
        <div style={defaultStyles.placeholder}>Loading booking options...</div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div style={defaultStyles.container}>
        <h2 style={defaultStyles.title}>{displayName}</h2>
        <div style={{ ...defaultStyles.placeholder, textAlign: 'left' }}>{loadError}</div>
      </div>
    );
  }

  if (!config || enabledServices.length === 0) {
    return (
      <div style={defaultStyles.container}>
        <h2 style={defaultStyles.title}>{displayName}</h2>
        <div style={defaultStyles.placeholder}>
          No multi-day booking services are configured. The site owner can enable them in the app dashboard.
        </div>
      </div>
    );
  }

  return (
    <div style={defaultStyles.container}>
      <h2 style={defaultStyles.title}>{displayName}</h2>
      <p style={defaultStyles.subtitle}>
        Choose a service, pick your dates, and complete your details to book multiple days at once.
      </p>

      {error && <div style={defaultStyles.error} role="alert">{error}</div>}
      {result?.remainingRanges && result.remainingRanges.length > 0 && (
        <div style={defaultStyles.success}>
          To book the remaining dates, start a new booking for:{' '}
          {result.remainingRanges.map((r) => `${formatDate(r.startDate)} – ${formatDate(r.endDate)}`).join('; ')}.
        </div>
      )}

      <div style={defaultStyles.sectionTitle}>Service</div>
      {enabledServices.map((s) => (
        <div key={s.id} style={defaultStyles.checkboxRow}>
          <input
            type="radio"
            name="service"
            checked={selectedServiceId === s.id}
            onChange={() => {
              setSelectedServiceId(s.id);
              setAvailability(null);
              setSelectedDates(new Set());
            }}
            style={defaultStyles.checkbox}
            id={`service-${s.id}`}
            aria-label={s.name}
          />
          <label htmlFor={`service-${s.id}`}>{s.name}</label>
        </div>
      ))}

      <div style={defaultStyles.sectionTitle}>Date range</div>
      <label style={defaultStyles.label}>Start date</label>
      <input
        type="date"
        value={startDate}
        onChange={(e) => setStartDate(e.target.value)}
        style={defaultStyles.input}
        aria-label="Start date"
      />
      <label style={defaultStyles.label}>End date</label>
      <input
        type="date"
        value={endDate}
        onChange={(e) => setEndDate(e.target.value)}
        style={defaultStyles.input}
        aria-label="End date"
      />
      <button
        type="button"
        onClick={fetchAvailability}
        disabled={loadingAvailability}
        style={defaultStyles.button}
      >
        {loadingAvailability ? 'Loading...' : 'Check availability'}
      </button>

      {availability && (
        <>
          <div style={defaultStyles.sectionTitle}>Select days to book</div>
          {availability.unavailableDates.length > 0 && (
            <p style={{ margin: '0 0 8px', fontSize: '0.9rem', color: '#555' }}>
              These dates are full: {availability.unavailableDates.map(formatDate).join(', ')}.
              {config.allowPartialDateBooking
                ? ' You can book the available days below.'
                : ' Only the first available range can be booked at once.'}
            </p>
          )}
          <button type="button" onClick={selectAllAvailable} style={defaultStyles.buttonSecondary}>
            Select all available
          </button>
          <div style={{ marginTop: '12px' }}>
            {availableDates.map((date) => {
              const daySlots = availability.slotsByDate[date] ?? [];
              const slot = daySlots[0];
              const spots = slot?.spotsLeft;
              return (
                <div key={date} style={defaultStyles.checkboxRow}>
                  <input
                    type="checkbox"
                    checked={selectedDates.has(date)}
                    onChange={() => toggleDate(date)}
                    style={defaultStyles.checkbox}
                    id={`day-${date}`}
                    aria-label={`Book ${formatDate(date)}`}
                  />
                  <label htmlFor={`day-${date}`}>
                    {formatDate(date)}
                    {spots !== undefined ? ` (${spots} spots left)` : ''}
                  </label>
                </div>
              );
            })}
          </div>

          <div style={defaultStyles.sectionTitle}>Your details</div>
          <label style={defaultStyles.label}>First name *</label>
          <input
            type="text"
            value={contact.firstName}
            onChange={(e) => setContact((c) => ({ ...c, firstName: e.target.value }))}
            style={defaultStyles.input}
            required
            aria-label="First name"
          />
          <label style={defaultStyles.label}>Last name *</label>
          <input
            type="text"
            value={contact.lastName}
            onChange={(e) => setContact((c) => ({ ...c, lastName: e.target.value }))}
            style={defaultStyles.input}
            required
            aria-label="Last name"
          />
          <label style={defaultStyles.label}>Email *</label>
          <input
            type="email"
            value={contact.email}
            onChange={(e) => setContact((c) => ({ ...c, email: e.target.value }))}
            style={defaultStyles.input}
            required
            aria-label="Email"
          />
          <label style={defaultStyles.label}>Phone (optional)</label>
          <input
            type="tel"
            value={contact.phone ?? ''}
            onChange={(e) => setContact((c) => ({ ...c, phone: e.target.value }))}
            style={defaultStyles.input}
            aria-label="Phone"
          />

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            style={defaultStyles.button}
          >
            {submitting ? 'Booking...' : `Book ${selectedDates.size} day(s) and go to checkout`}
          </button>
        </>
      )}
    </div>
  );
};

const BookingPageElement = reactToWebComponent(BookingPageWidget, React, ReactDOM, {
  props: {
    displayName: 'string',
    apiBaseUrl: 'string',
  },
});

export default BookingPageElement;
