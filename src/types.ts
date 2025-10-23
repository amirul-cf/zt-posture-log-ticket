export interface DevicePostureLog {
  ClientVersion?: string;
  DeviceID?: string;
  DeviceManufacturer?: string;
  DeviceModel?: string;
  DeviceName?: string;
  DeviceSerialNumber?: string;
  DeviceType?: string;
  Email?: string;
  OSVersion?: string;
  PolicyID?: string;
  PostureCheckName?: string;
  PostureCheckType?: string;
  PostureEvaluatedResult?: boolean;
  PostureExpectedJSON?: object;
  PostureReceivedJSON?: object;
  RegistrationID?: string;
  Timestamp?: string;
  UserUID?: string;
}

export interface JiraIssue {
  fields: {
    project: {
      key: string;
    };
    summary: string;
    description: {
      type: string;
      version: number;
      content: Array<{
        type: string;
        content?: Array<{
          type: string;
          text?: string;
          marks?: Array<{ type: string }>;
        }>;
      }>;
    };
    issuetype: {
      name: string;
    };
  };
}
