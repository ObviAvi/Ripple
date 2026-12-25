export type Props = Record<string, any>;
export type Condition = { type: string; [k: string]: any };
export type Filter = { condition_groups: { conditions: Condition[] }[] } | null;

export type Message = { name: string; subject_line: string; template_id: string; additional_filters?: Filter; [k: string]: any };
export type Action = { id: string; type: string; data: any; links: { next: string | null } };
export type Flow = { id: string; name: string; definition: { triggers: any[]; profile_filter: Filter; actions: Action[]; entry_action_id: string } };
export type Segment = { id: string; name: string; definition: Filter };
export type List = { id: string; name: string };
export type Campaign = { id: string; name: string; date: string; audienceId: string; included: string[]; excluded: string[]; subject: string; template_id: string };
export type Profile = { id: string; email: string; first: string; last: string; properties: Props; lists: string[] };
export type StoreEvent = { profileId: string; metricId: string; date: string; properties: Props };

export type Store = {
  name: string; today: string;
  metrics: Record<string, string>;
  lists: List[]; segments: Segment[]; flows: Flow[]; campaigns: Campaign[];
  templates: Record<string, { name: string; text: string }>;
  profiles: Profile[]; events: StoreEvent[];
};

export type Need = { field: string; op: 'equals' | 'older_than_years'; value: string };
export type MessageReading = {
  message: string;
  needsThing: boolean;      // false: makes sense for any customer
  needs: Need[];            // a current thing must match all of these
  minCount: number;         // how many current things the message assumes
  slot: string | null;      // names the thing stored under this prefix
  eventProperty: string | null; // names the thing given in this event property
  why: string;
};
export type Reading = {
  noun: string;
  slots: string[];
  derived: { property: string; rule: 'list' | 'count' | 'any_older_than_years'; field: string | null; years: number | null }[];
  messages: MessageReading[];
  lists: { list: string; needsThing: boolean; needs: Need[]; why: string }[];
};

export type Understanding = {
  status: 'clear' | 'unclear' | 'no_change';
  goneSlots: string[];
  summary: string;
  question: string | null;
};

export type Send = {
  date: string; message: string; subject: string; text: string;
  from: { kind: 'flow' | 'campaign'; id: string; name: string };
  event?: Props;
};
