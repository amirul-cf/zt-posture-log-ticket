# Zero Trust Device Posture Log Ticket System

This Cloudflare Worker automatically creates Jira tickets when device posture checks fail in Cloudflare Zero Trust.

## Overview

The system monitors device posture logs from Cloudflare Zero Trust and automatically creates Jira tickets for any failed posture checks. This helps security teams track and respond to compliance issues quickly.

## Architecture

```
Cloudflare Zero Trust → Logpush → Worker (HTTP Endpoint) → Jira API
```

1. **Cloudflare Zero Trust** performs device posture checks on WARP clients
2. **Logpush** sends device posture results to the Worker's HTTP endpoint
3. **Worker** filters for failed checks and creates Jira tickets
4. **Jira** receives tickets with detailed device and failure information

## Prerequisites

- Cloudflare account with Zero Trust (Enterprise plan for Logpush)
- Jira Cloud account with API access
- Node.js and npm installed locally
- Wrangler CLI installed (`npm install -g wrangler`)

## Setup Instructions

### 1. Clone and Install Dependencies

```bash
cd zt-log-ticket
npm install
```

### 2. Configure Jira Integration

#### Create a Jira API Token

1. Go to https://id.atlassian.com/manage-profile/security/api-tokens
2. Click "Create API token"
3. Give it a name (e.g., "Cloudflare ZT Integration")
4. Copy the token (you won't see it again)

#### Update Wrangler Configuration

Edit `wrangler.jsonc` and update the `vars` section:

```jsonc
"vars": {
  "JIRA_HOST": "your-domain.atlassian.net",
  "JIRA_EMAIL": "your-email@example.com",
  "JIRA_PROJECT_KEY": "PROJ",
  "JIRA_ISSUE_TYPE": "Task"
}
```

- **JIRA_HOST**: Your Jira domain (without https://)
- **JIRA_EMAIL**: Email associated with your Jira account
- **JIRA_PROJECT_KEY**: The project key where tickets will be created
- **JIRA_ISSUE_TYPE**: Issue type (Task, Bug, Incident, etc.)

### 3. Set Secrets

Set your Jira API token as a secret:

```bash
wrangler secret put JIRA_API_TOKEN
# Paste your Jira API token when prompted
```

Optionally, set a secret for authenticating Logpush requests:

```bash
wrangler secret put LOGPUSH_SECRET
# Enter a random secure token
```

### 4. Deploy the Worker

```bash
npm run deploy
```

After deployment, note the Worker URL (e.g., `https://zt-log-ticket.your-account.workers.dev`)

### 5. Configure Cloudflare Logpush

#### Via Dashboard

1. Log in to [Zero Trust Dashboard](https://one.dash.cloudflare.com/)
2. Go to **Logs** > **Logpush**
3. Click **Create a Logpush job** (or **Add a Logpush job** if first time)
4. Select **HTTP destination**

5. **Configure Destination:**
   - **HTTP endpoint**: Enter your Worker URL with authentication
     ```
     https://zt-log-ticket.your-account.workers.dev/logpush?header_Authorization=Bearer%20YOUR_SECRET
     ```
   - Replace `YOUR_SECRET` with your `LOGPUSH_SECRET` value
   - The `header_Authorization` parameter sets the Authorization header
   - Note: The space after "Bearer" must be URL-encoded as `%20`

6. Click **Continue**

7. **Select Dataset:**
   - Choose **Device Posture Results**
   - Click **Continue**

8. **Configure Job:**
   - **Job name**: `device-posture-failures`
   - **Filters**: (Optional) You can filter here, but the Worker also filters
   - **Fields**: Select fields or use "All fields"
     - Recommended fields:
       - ClientVersion
       - DeviceID
       - DeviceManufacturer
       - DeviceModel
       - DeviceName
       - DeviceSerialNumber
       - DeviceType
       - Email
       - OSVersion
       - PolicyID
       - PostureCheckName
       - PostureCheckType
       - PostureEvaluatedResult
       - PostureExpectedJSON
       - PostureReceivedJSON
       - RegistrationID
       - Timestamp
       - UserUID

9. **Advanced Options:**
   - **Timestamp format**: RFC3339 (recommended)
   - **Sampling rate**: 1 (no sampling)

10. Click **Submit**

#### Via API

```bash
# Set your variables
ACCOUNT_ID="your-account-id"
API_TOKEN="your-api-token"
WORKER_URL="https://zt-log-ticket.your-account.workers.dev/logpush"
LOGPUSH_SECRET="your-secret"

# Create the Logpush job
curl -X POST "https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/logpush/jobs" \
  -H "Authorization: Bearer ${API_TOKEN}" \
  -H "Content-Type: application/json" \
  --data '{
    "name": "device-posture-failures",
    "destination_conf": "'"${WORKER_URL}"'?header_Authorization=Bearer%20'"${LOGPUSH_SECRET}"'",
    "dataset": "device_posture_results",
    "enabled": true,
    "output_options": {
      "field_names": [
        "ClientVersion",
        "DeviceID",
        "DeviceManufacturer",
        "DeviceModel",
        "DeviceName",
        "DeviceSerialNumber",
        "DeviceType",
        "Email",
        "OSVersion",
        "PolicyID",
        "PostureCheckName",
        "PostureCheckType",
        "PostureEvaluatedResult",
        "PostureExpectedJSON",
        "PostureReceivedJSON",
        "RegistrationID",
        "Timestamp",
        "UserUID"
      ],
      "timestamp_format": "rfc3339"
    }
  }'
```

### 6. Verify Logpush Job

1. In Zero Trust Dashboard, go to **Logs** > **Logpush**
2. You should see your new job listed
3. Check the status - it should show as "Enabled"
4. Note the Job ID for future reference

You can also verify via API:

```bash
curl "https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/logpush/jobs/${JOB_ID}" \
  -H "Authorization: Bearer ${API_TOKEN}"
```

## Testing

### Test the Worker Locally

```bash
npm run dev
```

Send a test request:

```bash
curl -X POST http://localhost:8787/logpush \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_SECRET" \
  -d '{"DeviceID":"test-123","DeviceName":"Test Device","Email":"user@example.com","PostureCheckName":"OS Version Check","PostureCheckType":"os_version","PostureEvaluatedResult":false,"Timestamp":"2025-10-23T10:00:00Z"}'
```

### Health Check

```bash
curl https://zt-log-ticket.your-account.workers.dev/health
```

Expected response:

```json
{ "status": "ok" }
```

### Test in Production

To test the full integration:

1. **Generate a test failure** (optional):
   - Go to **Settings** > **WARP Client** > **Device posture checks**
   - Edit an existing check to make it fail temporarily (e.g., require a very high OS version)
   - Wait for a device to check in and fail

2. **Monitor Worker logs:**
   ```bash
   wrangler tail
   ```
   You should see:
   - Incoming log batches
   - Failed posture checks detected
   - Jira ticket creation attempts

3. **Check Jira:**
   - Go to your Jira project
   - Look for new tickets with "Device Posture Failed" in the summary
   - Verify the ticket contains device details

4. **Check Logpush status:**
   - In Zero Trust Dashboard, go to **Logs** > **Logpush**
   - Click on your job
   - Check "Last Push" timestamp
   - Look for any errors

## How It Works

### Log Processing

1. Worker receives POST request at `/logpush` endpoint
2. Validates authentication (if `LOGPUSH_SECRET` is configured)
3. Parses newline-delimited JSON logs
4. Filters for logs where `PostureEvaluatedResult === false`
5. Creates a Jira ticket for each failed check

### Jira Ticket Format

**Summary:**

```
Device Posture Failed: [Check Name] - [Device Name]
```

**Description includes:**

- Device Information (Name, ID, Email, Type, OS Version, Manufacturer, Model)
- Posture Check Details (Check Name, Type, Timestamp, Expected vs Received values)

### Response Format

```json
{
  "processed": 100,
  "failed_checks": 5,
  "tickets_created": 5,
  "tickets_failed": 0
}
```

## Monitoring

View Worker logs:

```bash
wrangler tail
```

Or in the Cloudflare Dashboard:

1. Go to **Workers & Pages**
2. Select **zt-log-ticket**
3. Click **Logs** tab

## Customization

### Modify Ticket Fields

Edit the `createJiraTicket` function in `src/index.ts` to customize:

- Ticket summary format
- Description content
- Additional Jira fields (priority, labels, assignee, etc.)

### Filter Specific Checks

Modify the filter logic to only create tickets for specific posture check types:

```typescript
const failedChecks = logs.filter(
  (log) =>
    log.PostureEvaluatedResult === false &&
    log.PostureCheckType === "os_version", // Only OS version checks
);
```

## Troubleshooting

### Logpush Job Not Sending Data

**Check 1: Verify job is enabled**

```bash
curl "https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/logpush/jobs/${JOB_ID}" \
  -H "Authorization: Bearer ${API_TOKEN}"
```

**Check 2: Validate destination**

- Test the Worker endpoint manually
- Ensure the URL is correct and accessible
- Verify authentication header is properly formatted

**Check 3: Confirm logs exist**

- Go to **Logs** > **Posture** in Zero Trust Dashboard
- Ensure there are recent posture check results
- Logs must exist before Logpush can send them

### Worker Not Receiving Logs

**Check 1: Worker logs**

```bash
wrangler tail
```

**Check 2: Test endpoint**

```bash
curl -X POST https://zt-log-ticket.your-account.workers.dev/logpush \
  -H "Authorization: Bearer YOUR_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"PostureEvaluatedResult":false,"DeviceName":"Test"}'
```

**Check 3: Verify authentication**

- Ensure `LOGPUSH_SECRET` matches in Worker and Logpush config
- Check URL encoding of the Authorization header
- Verify Authorization header format: `Bearer YOUR_SECRET`

### Jira Tickets Not Created

**Check 1: Jira credentials**

```bash
# Test Jira API access
curl -u "email@example.com:API_TOKEN" \
  -H "Content-Type: application/json" \
  https://your-domain.atlassian.net/rest/api/3/myself
```

**Check 2: Project permissions**

- Verify the Jira user can create issues in the project
- Check that the issue type exists in the project

**Check 3: Worker logs**

- Look for Jira API errors in Worker logs
- Check for authentication failures or permission errors

## Security Considerations

- **Secrets**: Never commit `JIRA_API_TOKEN` or `LOGPUSH_SECRET` to version control
- **Authentication**: Always use `LOGPUSH_SECRET` in production to prevent unauthorized log submissions
- **Jira Permissions**: Use a dedicated Jira account with minimal permissions (create issues only)
- **Rate Limiting**: Consider adding rate limiting if you expect high volumes of failed checks

## Cost Considerations

- **Cloudflare Workers**: Free tier includes 100,000 requests/day
- **Logpush**: Included with Enterprise Zero Trust plans
- **Jira API**: Check your Jira plan's API rate limits

## Advanced Configuration

### Logpush Filters

You can filter logs before sending to Worker to reduce volume:

**Filter only failed checks:**

1. Edit your Logpush job
2. Add a filter: `PostureEvaluatedResult == false`
3. This reduces the data sent to your Worker

However, keeping all logs and filtering in the Worker provides:
- Better visibility into total checks vs failures
- Ability to analyze trends
- Flexibility to change filtering logic without reconfiguring Logpush

**Custom filter example (via API):**

```json
{
  "filter": {
    "where": {
      "and": [
        { "key": "PostureEvaluatedResult", "operator": "eq", "value": false },
        { "key": "PostureCheckType", "operator": "eq", "value": "os_version" }
      ]
    }
  }
}
```

### Worker Deduplication with KV

For high-volume environments, implement deduplication to prevent duplicate tickets:

1. **Create KV namespace:**
   ```bash
   wrangler kv:namespace create "TICKETS"
   ```

2. **Update wrangler.jsonc:**
   ```jsonc
   "kv_namespaces": [
     { "binding": "TICKETS", "id": "your-kv-namespace-id" }
   ]
   ```

3. **Implement deduplication in Worker:**
   ```typescript
   // Check if ticket already created for this device/check in last hour
   const key = `${log.DeviceID}-${log.PostureCheckName}`;
   const existing = await env.TICKETS.get(key);
   if (existing) {
     console.log(`Skipping duplicate: ${key}`);
     return;
   }

   // Create ticket...

   // Store with 1 hour expiration
   await env.TICKETS.put(key, "true", { expirationTtl: 3600 });
   ```

### Multiple Destinations

You can create multiple Logpush jobs for different purposes:

1. One for failed checks → Jira (this Worker)
2. One for all checks → S3 (long-term storage)
3. One for critical checks → Splunk (SIEM)

### Webhook Notifications

Add Slack/Teams notifications to the Worker:

```typescript
// After creating Jira ticket
await fetch(env.SLACK_WEBHOOK_URL, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    text: `🚨 Device posture failed: ${log.DeviceName} - ${log.PostureCheckName}`,
  }),
});
```

### Monitoring and Maintenance

**Regular Checks:**
- **Weekly**: Review Jira tickets created
- **Monthly**: Analyze posture failure trends
- **Quarterly**: Review and update posture check requirements

**Metrics to Track:**
- Total posture checks performed
- Failure rate by check type
- Failure rate by device type/OS
- Time to remediation (ticket creation to resolution)

**Scaling Considerations for large deployments (1000+ devices):**
1. Implement batching: Group multiple failures into single tickets
2. Add rate limiting: Prevent ticket spam from repeated failures
3. Use KV for state: Track device compliance history
4. Consider D1: Store historical data for trend analysis

## Future Improvements

Here are potential enhancements that could be added to this system:

### 1. Ticket Aggregation

- **Batch multiple failures** into a single ticket
- Group by device, check type, or time window
- Reduce ticket spam during mass failures

### 2. Severity Classification

- **Assign priority levels** based on:
  - Type of posture check (critical vs. informational)
  - Number of failures for the same device
  - User role or department
- Set Jira priority field automatically

### 3. Multi-Channel Notifications

- **Slack/Teams integration** for real-time alerts
- Send notifications for critical failures
- Include quick links to Jira tickets

### 4. Analytics Dashboard

- **Store historical data** in Cloudflare D1 or R2
- Track trends:
  - Failure rates over time
  - Most common failure types
  - Devices with repeated issues
- Generate compliance reports

### 5. Auto-Remediation Workflows

- **Trigger automated responses** for common issues:
  - Send remediation instructions to users via email
  - Create self-service portals
  - Integrate with MDM systems

### 6. Smart Filtering

- **Configurable rules** for ticket creation:
  - Only create tickets after N consecutive failures
  - Ignore specific devices (test/staging)
  - Filter by user groups or departments

### 7. Ticket Enrichment

- **Add contextual information**:
  - User's recent activity from other logs
  - Device compliance history
  - Related security incidents
- Query additional APIs for device details

### 8. SLA Tracking

- **Monitor response times**:
  - Time from failure to ticket creation
  - Time to first response
  - Time to resolution
- Send escalation notifications for overdue tickets

### 9. Integration with SIEM

- **Forward critical failures** to security tools:
  - Splunk, Datadog, or other SIEM platforms
  - Correlate with other security events
  - Trigger automated security workflows

### 10. Custom Ticket Templates

- **Support multiple Jira projects** with different templates
- Route tickets based on:
  - Check type
  - Device type
  - User department
- Use different issue types (Bug, Incident, Task)

### 11. Webhook Support

- **Accept webhooks** from other systems
- Allow manual ticket creation via API
- Support custom integrations

### 12. Rate Limiting

- **Prevent API abuse**:
  - Limit tickets per device per hour
  - Throttle during mass failure events
  - Queue tickets during high load

### 13. Retry Logic

- **Handle transient failures**:
  - Retry failed Jira API calls
  - Use Cloudflare Queues for reliable delivery
  - Dead letter queue for failed tickets

### 14. Multi-Tenant Support

- **Support multiple organizations**:
  - Different Jira instances per tenant
  - Separate configuration per organization
  - Tenant isolation and security

## Resources

- [Cloudflare Zero Trust Docs](https://developers.cloudflare.com/cloudflare-one/)
- [Device Posture Logs](https://developers.cloudflare.com/cloudflare-one/insights/logs/posture-logs/)
- [Logpush Documentation](https://developers.cloudflare.com/logs/logpush/)
- [Jira REST API](https://developer.atlassian.com/cloud/jira/platform/rest/v3/)
- [Cloudflare Workers](https://developers.cloudflare.com/workers/)

## License

MIT
