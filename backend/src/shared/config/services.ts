export interface Service {
  name: string;
  url: string;
}

export const OBSERVABILITY_SERVICES: Service[] = [
  { name: "Datadog", url: "https://www.datadoghq.com" },
  { name: "New Relic", url: "https://newrelic.com" },
  { name: "Dynatrace", url: "https://www.dynatrace.com" },
  { name: "Splunk Observability", url: "https://www.splunk.com/en_us/products/observability.html" },
  { name: "Elastic Observability", url: "https://www.elastic.co/observability" },
  { name: "AppDynamics", url: "https://www.appdynamics.com" },
  { name: "Grafana Cloud", url: "https://grafana.com/products/cloud/" },
  { name: "Chronosphere", url: "https://chronosphere.io" },
  { name: "Honeycomb", url: "https://www.honeycomb.io" },
  { name: "SigNoz", url: "https://signoz.io" },
  { name: "Coralogix", url: "https://coralogix.com" },
  { name: "SolarWinds Observability", url: "https://www.solarwinds.com/solarwinds-observability" },
  { name: "LogicMonitor", url: "https://www.logicmonitor.com" },
  { name: "Sumo Logic", url: "https://www.sumologic.com" },
  { name: "Better Stack", url: "https://betterstack.com" },
  { name: "AWS CloudWatch", url: "https://aws.amazon.com/cloudwatch/" },
  { name: "Azure Monitor", url: "https://azure.microsoft.com/en-us/products/monitor/" },
  { name: "Google Cloud Operations", url: "https://cloud.google.com/products/operations" },
  { name: "Instana (IBM)", url: "https://www.instana.com" },
  { name: "Sentry", url: "https://sentry.io" },
  { name: "Rollbar", url: "https://rollbar.com" },
  { name: "Bugsnag", url: "https://www.bugsnag.com" },
  { name: "PagerDuty", url: "https://www.pagerduty.com" },
  { name: "Middleware", url: "https://middleware.io" },
  { name: "Lightstep (ServiceNow)", url: "https://lightstep.com" },
  { name: "Monte Carlo", url: "https://www.montecarlodata.com" },
  { name: "Acceldata", url: "https://www.acceldata.io" },
  { name: "Great Expectations", url: "https://greatexpectations.io" },
  { name: "Bigeye", url: "https://www.bigeye.com" },
  { name: "Anomalo", url: "https://www.anomalo.com" },
  { name: "Zenduty", url: "https://www.zenduty.com" },
  { name: "Treblle", url: "https://treblle.com" },
  { name: "Uptrace", url: "https://uptrace.dev" },
  { name: "OpenObserve", url: "https://openobserve.ai" },
  { name: "Atlan", url: "https://atlan.com" },
  { name: "Pingdom", url: "https://www.pingdom.com" },
  { name: "StatusPage", url: "https://www.atlassian.com/software/statuspage" },
  { name: "UptimeRobot", url: "https://uptimerobot.com" },
  { name: "Site24x7", url: "https://www.site24x7.com" },
  { name: "Dotcom-Monitor", url: "https://www.dotcom-monitor.com" },
  { name: "AlertSite", url: "https://smartbear.com/product/alertsite/" },
  { name: "GTmetrix", url: "https://gtmetrix.com" },
  { name: "WebPageTest", url: "https://www.webpagetest.org" },
  { name: "Pingometer", url: "https://pingometer.com" },
  { name: "StatusCake", url: "https://www.statuscake.com" },
  { name: "Ghost Inspector", url: "https://ghostinspector.com" },
  { name: "Raygun", url: "https://raygun.com" },
  { name: "TrackJS", url: "https://trackjs.com" },
  { name: "LogRocket", url: "https://logrocket.com" },
  { name: "FullStory", url: "https://www.fullstory.com" },
  { name: "AWS S3", url: "https://aws.amazon.com/s3/" }
];

export const getServiceByUrl = (url: string): Service | undefined => {
  try {
    const urlObj = new URL(url);
    const urlHost = urlObj.hostname.toLowerCase();
    
    return OBSERVABILITY_SERVICES.find(service => {
      try {
        const serviceHost = new URL(service.url).hostname.toLowerCase();
        
        // Create regex patterns for matching
        const patterns = [
          new RegExp(`^${serviceHost.replace(/\./g, '\\.')}$`, 'i'),
          new RegExp(`\\.${serviceHost.replace(/\./g, '\\.')}$`, 'i'),
          new RegExp(`^${serviceHost.replace(/www\./g, '').replace(/\./g, '\\.')}$`, 'i'),
          new RegExp(`\\.${serviceHost.replace(/www\./g, '').replace(/\./g, '\\.')}$`, 'i')
        ];
        
        return patterns.some(pattern => pattern.test(urlHost));
      } catch (e) {
        return false;
      }
    });
  } catch (e) {
    return undefined;
  }
};

export const getServiceByName = (name: string): Service | undefined => {
  return OBSERVABILITY_SERVICES.find(service => 
    service.name.toLowerCase() === name.toLowerCase()
  );
};