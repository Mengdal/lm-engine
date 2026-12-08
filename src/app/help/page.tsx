'use client';

import * as React from 'react';
import {
  ArrowRight,
  Cpu,
  ExternalLink,
  HelpCircle,
  Layers,
  Radio,
  Server,
  Terminal,
  Workflow,
} from 'lucide-react';
import { AppLayout } from '@/components/layout';
import { useT } from '@/lib/i18n';
import type { MessageKey, Translate } from '@/lib/i18n';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { INDUSTRIAL_DRIVERS, DRIVER_CATEGORIES } from '@/lib/ekuiper/driver-catalog';

const buildDocLinks = (t: Translate) => [
  {
    title: t('admin.helpDocsTitle'),
    desc: t('admin.helpDocsHint'),
    url: 'https://ekuiper.org/docs/en/latest/',
    tag: t('admin.tagOfficialDocs'),
  },
  {
    title: t('admin.helpGithubTitle'),
    desc: t('admin.helpGithubHint'),
    url: 'https://github.com/lf-edge/ekuiper',
    tag: t('admin.tagEngine'),
  },
  {
    title: t('admin.helpFunctionsTitle'),
    desc: t('admin.helpFunctionsHint'),
    url: 'https://ekuiper.org/docs/en/latest/sqls/functions/overview.html',
    tag: t('admin.tagSqlReference'),
  },
  {
    title: t('admin.helpPluginGuide'),
    desc: t('admin.helpPluginHint'),
    url: 'https://ekuiper.org/docs/en/latest/extension/overview.html',
    tag: t('admin.tagExtensions'),
  },
];

const buildCliSnippets = (t: Translate) => [
  {
    cmd: 'kuiperd',
    desc: t('admin.cliStartDaemon'),
  },
  {
    cmd: 'bin/kuiper create rule <rule_id> -f <rule.json>',
    desc: t('admin.cliDeployRule'),
  },
  {
    cmd: 'bin/kuiper getstatus rule <rule_id>',
    desc: t('admin.cliInspectRule'),
  },
  {
    cmd: 'bin/kuiper query',
    desc: t('admin.cliQueryShell'),
  },
];

const DRIVER_CATEGORY_KEYS: Record<string, MessageKey> = {
  'Modbus': 'admin.helpIndustryModbus',
  'Metering & Instruments': 'admin.helpIndustryMetering',
  'PLC & Automation': 'admin.helpIndustryPlc',
  'OPC': 'admin.helpIndustryOpc',
  'Power & Energy': 'admin.helpIndustryPower',
  'CNC & Injection Molding': 'admin.helpIndustryCnc',
  'Building Automation': 'admin.helpIndustryBuilding',
  'Solar, UPS & Fire Safety': 'admin.helpIndustrySolar',
  'Water & Environment': 'admin.helpIndustryWater',
  'Databases & IT': 'admin.helpIndustryIt',
  'Platform Integrations': 'admin.helpIndustryPlatforms',
};

/** driver-catalog keeps categories in English; the UI resolves them per locale. */
function driverCategoryLabel(category: string, t: Translate): string {
  const key = DRIVER_CATEGORY_KEYS[category];
  return key ? t(key) : category;
}

export default function HelpPage() {
  const t = useT();
  // Built per render so the catalog follows the active locale.
  const docLinks = buildDocLinks(t);
  const cliSnippets = buildCliSnippets(t);
  return (
    <AppLayout title={t('nav.help')}>
      <div className="mx-auto max-w-5xl flex flex-col gap-8 pb-12">
        {/* Header */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <HelpCircle className="size-5 text-primary" />
            <h2 className="text-2xl font-semibold tracking-tight">{t('admin.docsRef')}</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            {t('admin.helpIntro')}
          </p>
        </div>

        {/* Documentation Portals */}
        <div className="grid gap-4 sm:grid-cols-2">
          {docLinks.map((doc) => (
            <Card
              key={doc.title}
              className="group relative flex flex-col justify-between overflow-hidden border-border/80 bg-card/60 transition-colors hover:border-primary/40 hover:bg-card/90"
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline" className="font-mono text-[10px] text-muted-foreground font-normal">
                    {doc.tag}
                  </Badge>
                  <ExternalLink className="size-3.5 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
                <CardTitle className="pt-2 text-base font-semibold tracking-tight text-foreground">
                  {doc.title}
                </CardTitle>
                <CardDescription className="text-xs leading-relaxed text-muted-foreground">
                  {doc.desc}
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="w-full justify-between text-xs transition-transform duration-150 active:scale-[0.97]"
                >
                  <a href={doc.url} target="_blank" rel="noopener noreferrer">{t('admin.openDocs')}<ArrowRight className="size-3.5" />
                  </a>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* System Architecture Overview */}
        <Card className="border-border/80 bg-card/40">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Layers className="size-4 text-primary" />
              <CardTitle className="text-sm font-semibold tracking-tight">{t('admin.helpArchitectureTitle')}</CardTitle>
            </div>
            <CardDescription className="text-xs">
              {t('admin.helpArchitectureHint')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-lg border border-border/60 bg-muted/20 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Radio className="size-4 text-blue-500" />
                  {t('admin.helpStepSource')}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {t('admin.helpStepSourceHint')}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge variant="secondary" className="font-mono text-[10px]">MQTT</Badge>
                  <Badge variant="secondary" className="font-mono text-[10px]">Neuron</Badge>
                  <Badge variant="secondary" className="font-mono text-[10px]">OPC-UA</Badge>
                </div>
              </div>

              <div className="rounded-lg border border-border/60 bg-muted/20 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Workflow className="size-4 text-emerald-500" />
                  {t('admin.helpStepEngine')}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {t('admin.helpStepEngineHint')}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge variant="secondary" className="font-mono text-[10px]">Windowing</Badge>
                  <Badge variant="secondary" className="font-mono text-[10px]">Topologies</Badge>
                  <Badge variant="secondary" className="font-mono text-[10px]">DSP / AI</Badge>
                </div>
              </div>

              <div className="rounded-lg border border-border/60 bg-muted/20 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Server className="size-4 text-amber-500" />
                  {t('admin.helpStepSink')}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {t('admin.helpStepSinkHint')}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge variant="secondary" className="font-mono text-[10px]">InfluxDB</Badge>
                  <Badge variant="secondary" className="font-mono text-[10px]">REST</Badge>
                  <Badge variant="secondary" className="font-mono text-[10px]">Kafka</Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Industrial Protocols & Southbound Drivers Reference */}
        <Card className="border-border/80 bg-card/60">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cpu className="size-4 text-primary" />
                <CardTitle className="text-sm font-semibold tracking-tight">{t('admin.helpIndustries')}</CardTitle>
              </div>
              <Badge variant="outline" className="font-mono text-[10px]">
                {t('admin.driverCount', { count: INDUSTRIAL_DRIVERS.length })}
              </Badge>
            </div>
            <CardDescription className="text-xs">
              {t('admin.helpIndustriesHint')}
            </CardDescription>
          </CardHeader>
          <CardContent className="max-h-[32rem] overflow-y-auto">
            <div className="divide-y divide-border/60 rounded-lg border border-border/50">
              {DRIVER_CATEGORIES.map((category) => {
                const drivers = INDUSTRIAL_DRIVERS.filter((d) => d.category === category);
                return (
                  <div
                    key={category}
                    className="grid gap-2 px-3 py-3 sm:grid-cols-[10rem_minmax(0,1fr)]"
                  >
                    <div className="flex items-baseline justify-between gap-2 sm:block">
                      <span className="text-xs font-semibold text-foreground">
                        {driverCategoryLabel(category, t)}
                      </span>
                      <span className="text-[10px] font-mono text-muted-foreground sm:mt-0.5 sm:block">
                        {drivers.length}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-[11px] leading-5 text-muted-foreground">
                      {drivers.map((d, index) => (
                        <React.Fragment key={d.id}>
                          <span
                            title={`${driverCategoryLabel(d.category, t)}${d.port ? ` · ${t('admin.defaultPort')}: ${d.port}` : ''}`}
                            className="cursor-help hover:text-foreground"
                          >
                            {d.name}
                            {d.port && (
                              <span className="text-[9px] text-muted-foreground/70">:{d.port}</span>
                            )}
                          </span>
                          {index < drivers.length - 1 && (
                            <span className="text-border" aria-hidden="true">·</span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* CLI Reference */}
        <Card className="border-border/80 bg-card/40">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Terminal className="size-4 text-primary" />
              <CardTitle className="text-sm font-semibold tracking-tight">{t('admin.cliQuickCommands')}</CardTitle>
            </div>
            <CardDescription className="text-xs">{t('admin.cliQuickCommandsHint')}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {cliSnippets.map((snippet) => (
              <div
                key={snippet.cmd}
                className="flex flex-col justify-between gap-1 rounded-md border border-border/50 bg-muted/30 p-2.5 sm:flex-row sm:items-center"
              >
                <code className="font-mono text-xs text-primary">{snippet.cmd}</code>
                <span className="text-xs text-muted-foreground">{snippet.desc}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
