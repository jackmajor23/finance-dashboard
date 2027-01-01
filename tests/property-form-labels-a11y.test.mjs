import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('property calculation engine loads before the property UI module', () => {
  const calculationsIndex = html.indexOf('js/property-calculations.js?v=20270101-pure-property-calculations-1');
  const propertiesIndex = html.indexOf('js/properties.js?v=20270101-close-ended-property-tenant-timeline-26');
  assert.ok(calculationsIndex >= 0 && propertiesIndex > calculationsIndex);
});

test('property edit fields have explicit labels across identity, purchase, mortgage and rental sections', () => {
  const controls = [
    'ep-nickname', 'ep-address', 'ep-type', 'ep-tenure', 'ep-leaseyears',
    'ep-servicecharge', 'ep-groundrent', 'ep-purchase', 'ep-deposit',
    'ep-purchasedate', 'ep-estvalue', 'ep-morttype', 'ep-lender',
    'ep-mortaccno', 'ep-balance', 'ep-rate', 'ep-mortend', 'ep-monthly',
    'ep-rental', 'ep-tenancystart', 'ep-tenancyend', 'ep-agentfees', 'ep-notes'
  ];
  for (const id of controls) {
    assert.match(html, new RegExp('<label\\s+for="' + id + '">'), id + ' needs an explicitly associated label');
    assert.match(html, new RegExp('<(?:input|select|textarea)\\b[^>]*\\bid="' + id + '"'), id + ' control must remain present');
  }
});
