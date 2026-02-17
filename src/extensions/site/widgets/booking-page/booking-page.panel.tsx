import React, { type FC, useState, useEffect, useCallback } from 'react';
import { widget } from '@wix/editor';
import {
  SidePanel,
  WixDesignSystemProvider,
  Input,
  FormField,
  SectionHelper,
  Box,
} from '@wix/design-system';
import '@wix/design-system/styles.global.css';

const SITE_WIDGETS_DOCS = 'https://dev.wix.com/docs/wix-cli/guides/extensions/site-extensions/site-widgets/site-widget-extension-files-and-code';

const Panel: FC = () => {
  const [displayName, setDisplayName] = useState<string>('');
  const [apiBaseUrl, setApiBaseUrl] = useState<string>('');

  useEffect(() => {
    Promise.all([
      widget.getProp('display-name'),
      widget.getProp('api-base-url'),
    ])
      .then(([displayNameVal, apiBaseUrlVal]) => {
        setDisplayName(displayNameVal || 'Multi-day booking');
        setApiBaseUrl(apiBaseUrlVal || '');
      })
      .catch((error) => console.error('Failed to fetch widget properties:', error));
  }, []);

  const handleDisplayNameChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const newDisplayName = event.target.value;
    setDisplayName(newDisplayName);
    widget.setProp('display-name', newDisplayName);
  }, []);

  const handleApiBaseUrlChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const newApiBaseUrl = event.target.value;
    setApiBaseUrl(newApiBaseUrl);
    widget.setProp('api-base-url', newApiBaseUrl);
  }, []);

  return (
    <WixDesignSystemProvider>
      <SidePanel width="300" height="100vh">
        <SidePanel.Header title="Booking widget settings" />
        <SidePanel.Content noPadding stretchVertically>
          <Box padding="16px" direction="vertical" gap="24px">
            <SidePanel.Field>
              <FormField
                label="Display name"
                infoContent="Title shown at the top of the widget on your site."
              >
                <Input
                  type="text"
                  value={displayName}
                  onChange={handleDisplayNameChange}
                  placeholder="Multi-day booking"
                  aria-label="Display name"
                />
              </FormField>
            </SidePanel.Field>
            <SidePanel.Field>
              <FormField
                label="App backend URL"
                infoContent="URL of your app backend (e.g. from the app dashboard or deployment). Required so the widget can load services and complete bookings. Do not add a trailing slash."
              >
                <Input
                  type="url"
                  value={apiBaseUrl}
                  onChange={handleApiBaseUrlChange}
                  placeholder="https://your-app.wix.run"
                  aria-label="App backend URL"
                />
              </FormField>
            </SidePanel.Field>
          </Box>
        </SidePanel.Content>
        <SidePanel.Footer noPadding>
          <SectionHelper fullWidth appearance="success" border="topBottom">
            Customers will choose a service, dates, and enter their details; they are then taken to checkout to pay for all selected days. Learn more about <a href={SITE_WIDGETS_DOCS} target="_blank" rel="noopener noreferrer" title="Site Widget docs">Site Widgets</a>.
          </SectionHelper>
        </SidePanel.Footer>
      </SidePanel>
    </WixDesignSystemProvider>
  );
};

export default Panel;
