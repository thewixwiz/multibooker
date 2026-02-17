import type { FC } from 'react';
import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Button,
  Checkbox,
  EmptyState,
  FormField,
  Page,
  Text,
  ToggleSwitch,
  WixDesignSystemProvider,
} from '@wix/design-system';
import '@wix/design-system/styles.global.css';
import { httpClient } from '@wix/essentials';
import type { MultibookerConfig } from '../../../../types/multibooker.js';

interface Service {
  id: string;
  name: string;
  description: string;
}

function getApiBase(): string {
  if (typeof window === 'undefined') return '';
  return window.location.origin;
}

const DashboardPage: FC = () => {
  const [config, setConfig] = useState<MultibookerConfig>({
    serviceIds: [],
    allowPartialDateBooking: true,
    showRemainingCapacity: false,
  });
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  const loadConfig = useCallback(async () => {
    const base = getApiBase();
    console.log('[Multibook] loadConfig: base=', base, 'url=', `${base}/api/config`);
    try {
      const res = await httpClient.fetchWithAuth(`${base}/api/config`);
      console.log('[Multibook] loadConfig: status=', res.status, res.statusText);
      if (!res.ok) throw new Error('Failed to load config');
      const data = (await res.json()) as MultibookerConfig;
      console.log('[Multibook] loadConfig: data=', data);
      setConfig(data);
    } catch (e) {
      console.error('[Multibook] loadConfig error:', e);
      setError(e instanceof Error ? e.message : 'Failed to load config');
    }
  }, []);

  const loadServices = useCallback(async () => {
    const base = getApiBase();
    console.log('[Multibook] loadServices: base=', base, 'url=', `${base}/api/services`);
    try {
      const res = await httpClient.fetchWithAuth(`${base}/api/services`);
      console.log('[Multibook] loadServices: status=', res.status, res.statusText);
      const raw = await res.text();
      console.log('[Multibook] loadServices: raw response=', raw);
      if (!res.ok) throw new Error('Failed to load services');
      const data = JSON.parse(raw) as { services?: Service[] };
      const list = data.services ?? [];
      console.log('[Multibook] loadServices: parsed services count=', list.length, 'services=', list);
      setServices(list);
    } catch (e) {
      console.error('[Multibook] loadServices error:', e);
      setError(e instanceof Error ? e.message : 'Failed to load services');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    console.log('[Multibook] useEffect: starting load (config + services)');
    setLoading(true);
    setError(null);
    Promise.all([loadConfig(), loadServices()]).finally(() => {
      if (!cancelled) {
        console.log('[Multibook] useEffect: load finished, setting loading=false');
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [loadConfig, loadServices]);

  useEffect(() => {
    if (!loading) {
      console.log('[Multibook] state after load: services.length=', services.length, 'config.serviceIds=', config.serviceIds, 'error=', error);
    }
  }, [loading, services.length, config.serviceIds, error]);

  const handleServiceToggle = (serviceId: string, checked: boolean) => {
    setConfig((prev) => ({
      ...prev,
      serviceIds: checked
        ? [...prev.serviceIds, serviceId]
        : prev.serviceIds.filter((id) => id !== serviceId),
    }));
    setSaveSuccess(false);
  };

  const handleAllowPartialChange = () => {
    setConfig((prev) => ({ ...prev, allowPartialDateBooking: !prev.allowPartialDateBooking }));
    setSaveSuccess(false);
  };

  const handleShowCapacityChange = () => {
    setConfig((prev) => ({ ...prev, showRemainingCapacity: !prev.showRemainingCapacity }));
    setSaveSuccess(false);
  };

  const handleSave = async () => {
    const base = getApiBase();
    setSaving(true);
    setError(null);
    setSaveSuccess(false);
    try {
      const res = await httpClient.fetchWithAuth(`${base}/api/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      if (!res.ok) throw new Error('Failed to save config');
      setSaveSuccess(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <WixDesignSystemProvider features={{ newColorsBranding: true }}>
        <Page>
          <Page.Header title="Multi-day booking" subtitle="Configure which Wix Bookings classes support multi-day booking." />
          <Page.Content>
            <Text>Loading...</Text>
          </Page.Content>
        </Page>
      </WixDesignSystemProvider>
    );
  }

  return (
    <WixDesignSystemProvider features={{ newColorsBranding: true }}>
      <Page>
        <Page.Header
          title="Multi-day booking"
          subtitle="Configure which Wix Bookings classes support multi-day booking and how partial dates are handled."
        />
        <Page.Content>
          {error && (
            <Box marginBottom="12px">
              <Text skin="error">{error}</Text>
            </Box>
          )}
          {saveSuccess && (
            <Box marginBottom="12px">
              <Text skin="success">Settings saved.</Text>
            </Box>
          )}

          <Box marginBottom="24px">
            <Text tagName="h3" typography="t3">
              Multi-day booking services
            </Text>
            <Text secondary>Select which CLASS services customers can book for multiple days at once. Customers choose one service per booking.</Text>
            {services.length === 0 ? (
              <EmptyState
                title="No class services found"
                subtitle="Create a class service in Wix Bookings (Bookings Settings) to enable it here."
                skin="page"
              />
            ) : (
              <Box marginTop="12px" flexDirection="column" gap="12px">
                {services.map((s) => (
                  <FormField key={s.id} labelPlacement="right" stretchContent={false}>
                    <Checkbox
                      checked={config.serviceIds.includes(s.id)}
                      onChange={(e) => handleServiceToggle(s.id, (e.target as HTMLInputElement).checked)}
                    >
                      {s.name}
                      {s.description ? ` — ${s.description}` : ''}
                    </Checkbox>
                  </FormField>
                ))}
              </Box>
            )}
          </Box>

          <Box marginBottom="24px">
            <Text tagName="h3" typography="t3">
              Partial date booking
            </Text>
            <FormField
              label="Allow partial date booking"
              labelPlacement="right"
              infoContent="When on: if some days in the customer's range are full, they can still book the other days in one go. When off: only the first contiguous available range is bookable per request; they must book remaining dates separately."
              stretchContent={false}
            >
              <ToggleSwitch
                checked={config.allowPartialDateBooking}
                onChange={handleAllowPartialChange}
              />
            </FormField>
          </Box>

          <Box marginBottom="24px">
            <Text tagName="h3" typography="t3">
              Show remaining capacity
            </Text>
            <FormField
              label="Show customers how many spots are left"
              labelPlacement="right"
              infoContent="When on, availability shows remaining capacity (e.g. 3 spots left) per session. When off, only available or full is shown."
              stretchContent={false}
            >
              <ToggleSwitch
                checked={config.showRemainingCapacity}
                onChange={handleShowCapacityChange}
              />
            </FormField>
          </Box>

          <Box>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save settings'}
            </Button>
          </Box>
        </Page.Content>
      </Page>
    </WixDesignSystemProvider>
  );
};

export default DashboardPage;
