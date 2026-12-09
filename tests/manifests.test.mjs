// @ts-check
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

/** @param {string} file */
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));

it('keeps versions in sync across package.json, plugin.json and marketplace.json', () => {
  const v = json('package.json').version;
  expect(v).toBe('0.2.0');
  expect(json('.claude-plugin/plugin.json').version).toBe(v);
  expect(json('.claude-plugin/marketplace.json').plugins[0].version).toBe(v);
});

it('names the plugin and its marketplace mainstreetscout', () => {
  expect(json('.claude-plugin/plugin.json')).toMatchObject({
    name: 'mainstreetscout',
    license: 'MIT',
  });
  expect(json('.claude-plugin/marketplace.json')).toMatchObject({
    name: 'mainstreetscout',
    plugins: [{ name: 'mainstreetscout', source: './' }],
  });
});

it('configures Playwright MCP in isolated mode', () => {
  expect(json('.mcp.json').mcpServers.playwright).toEqual({
    command: 'npx',
    args: ['@playwright/mcp@latest', '--isolated'],
  });
});
