import { DevicePostureLog, JiraIssue } from "./types";

/**
 * Create a Jira ticket for a failed device posture check
 */
export async function createJiraTicket(
  log: DevicePostureLog,
  env: Env,
): Promise<void> {
  if (
    !env.JIRA_HOST ||
    !env.JIRA_EMAIL ||
    !env.JIRA_API_TOKEN ||
    !env.JIRA_PROJECT_KEY
  ) {
    throw new Error("Jira configuration missing");
  }

  // Create ticket summary
  const summary = `Device Posture Failed: ${log.PostureCheckName || "Unknown Check"} - ${log.DeviceName || log.DeviceID || "Unknown Device"}`;

  // Create detailed description in Atlassian Document Format (ADF)
  const description = {
    type: "doc",
    version: 1,
    content: [
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "A device posture check has failed.",
            marks: [{ type: "strong" }],
          },
        ],
      },
      {
        type: "heading",
        attrs: { level: 3 },
        content: [{ type: "text", text: "Device Information" }],
      },
      {
        type: "bulletList",
        content: [
          ...(log.DeviceName
            ? [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          text: `Device Name: ${log.DeviceName}`,
                        },
                      ],
                    },
                  ],
                },
              ]
            : []),
          ...(log.DeviceID
            ? [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        { type: "text", text: `Device ID: ${log.DeviceID}` },
                      ],
                    },
                  ],
                },
              ]
            : []),
          ...(log.Email
            ? [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        { type: "text", text: `User Email: ${log.Email}` },
                      ],
                    },
                  ],
                },
              ]
            : []),
          ...(log.DeviceType
            ? [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          text: `Device Type: ${log.DeviceType}`,
                        },
                      ],
                    },
                  ],
                },
              ]
            : []),
          ...(log.OSVersion
            ? [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        { type: "text", text: `OS Version: ${log.OSVersion}` },
                      ],
                    },
                  ],
                },
              ]
            : []),
          ...(log.DeviceManufacturer
            ? [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          text: `Manufacturer: ${log.DeviceManufacturer}`,
                        },
                      ],
                    },
                  ],
                },
              ]
            : []),
          ...(log.DeviceModel
            ? [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        { type: "text", text: `Model: ${log.DeviceModel}` },
                      ],
                    },
                  ],
                },
              ]
            : []),
        ],
      },
      {
        type: "heading",
        attrs: { level: 3 },
        content: [{ type: "text", text: "Posture Check Details" }],
      },
      {
        type: "bulletList",
        content: [
          ...(log.PostureCheckName
            ? [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          text: `Check Name: ${log.PostureCheckName}`,
                        },
                      ],
                    },
                  ],
                },
              ]
            : []),
          ...(log.PostureCheckType
            ? [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          text: `Check Type: ${log.PostureCheckType}`,
                        },
                      ],
                    },
                  ],
                },
              ]
            : []),
          ...(log.Timestamp
            ? [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        { type: "text", text: `Timestamp: ${log.Timestamp}` },
                      ],
                    },
                  ],
                },
              ]
            : []),
          ...(log.PostureExpectedJSON
            ? [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          text: `Expected: ${JSON.stringify(log.PostureExpectedJSON)}`,
                        },
                      ],
                    },
                  ],
                },
              ]
            : []),
          ...(log.PostureReceivedJSON
            ? [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "paragraph",
                      content: [
                        {
                          type: "text",
                          text: `Received: ${JSON.stringify(log.PostureReceivedJSON)}`,
                        },
                      ],
                    },
                  ],
                },
              ]
            : []),
        ],
      },
    ],
  };

  const issue: JiraIssue = {
    fields: {
      project: {
        key: env.JIRA_PROJECT_KEY,
      },
      summary,
      description,
      issuetype: {
        name: env.JIRA_ISSUE_TYPE || "Task",
      },
    },
  };

  // Create Basic Auth header
  const auth = btoa(`${env.JIRA_EMAIL}:${env.JIRA_API_TOKEN}`);

  const response = await fetch(`https://${env.JIRA_HOST}/rest/api/3/issue`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(issue),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("Jira API error:", response.status, errorText);
    throw new Error(
      `Failed to create Jira ticket: ${response.status} ${errorText}`,
    );
  }

  const result = (await response.json()) as { key: string };
  console.log(`Created Jira ticket: ${result.key}`);
}
