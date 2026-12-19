export type ProjectType =
  | 'tech'
  | 'cultural'
  | 'research'
  | 'civil'
  | 'business'
  | 'education'
  | 'social'
  | 'event';

export type ExecutionLevel = 'lite' | 'standard' | 'enterprise';

export type ProjectStatus =
  | 'idea_draft'
  | 'active'
  | 'on_hold'
  | 'killed'
  | 'completed'
  | 'closed';

export type DocumentFamily = 'research' | 'design' | 'project' | 'control';
export type DocumentLevel = 'L1' | 'L2' | 'L3' | 'L4' | 'L5';
export type DocumentStatus =
  | 'Draft'
  | 'Under Review'
  | 'Approved'
  | 'Rejected'
  | 'Superseded'
  | 'Archived';

export type ActivityStatus = 'pending' | 'in_progress' | 'completed' | 'skipped';
export type GateCode = 'G0' | 'G1' | 'G2' | 'G3' | 'G4' | 'G5' | 'G6' | 'G7' | 'CLOSURE';
export type GateDecisionValue = 'pending' | 'go' | 'revise' | 'hold' | 'kill';
export type AiLevel = 'NONE' | 'AI-1' | 'AI-2' | 'AI-3';

export interface ActivityDefinition {
  code: string;
  title: string;
  description: string;
  requiredForLite: boolean;
}

export interface DocumentTemplateDef {
  docKey: string; // DOC-001 .. DOC-080
  number: string; // 001 .. 080
  titleFa: string;
  titleEn: string;
  stageNumber: number;
  family: DocumentFamily;
  docLevel: DocumentLevel;
  requiredForLite: boolean;
  purpose: string;
  inputs: string;
  promptHint: string;
  qualityCriteria: string[];
  sections: string[];
}

export interface StageDefinition {
  number: number;
  code: string; // I2E-01 .. I2E-10
  titleFa: string;
  titleEn: string;
  shortTitleFa: string;
  goal: string;
  scientificFoundations: string[];
  inputs: string[];
  sequence: string[];
  methodsAndTools: string[];
  outputs: string[];
  acceptanceCriteria: string[];
  roles: string[];
  aiRole: string[];
  gateCode: GateCode | null;
  gateTitle: string;
  gateDescription: string;
  activities: ActivityDefinition[];
  docKeys: string[];
}

export interface GateDefinition {
  code: GateCode;
  stageNumber: number; // 0 for G0 (after idea registration)
  titleFa: string;
  decisionTitle: string;
  possibleDecisions: GateDecisionValue[];
  criteria: string[];
}

export interface ProjectRecord {
  id: string;
  ownerId: string;
  code: string;
  title: string;
  summary?: string;
  projectType: ProjectType;
  executionLevel: ExecutionLevel;
  methodologyVersionId: string;
  methodologyVersionLabel?: string;
  currentStageNumber: number;
  status: ProjectStatus;
  problemStatement?: string;
  sponsorName?: string;
  projectManagerName?: string;
  budgetBaseline: number;
  actualCost: number;
  plannedValue: number;
  earnedValue: number;
  progressPercent: number;
  completedActivityCount: number;
  approvedDocCount: number;
  approvedGates: GateCode[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProjectDocumentRecord {
  id: string;
  ownerId: string;
  projectId: string;
  docKey: string;
  documentCode: string;
  title: string;
  stageNumber: number;
  family: DocumentFamily;
  docLevel: DocumentLevel;
  version: string;
  status: DocumentStatus;
  ownerName?: string;
  authorName?: string;
  reviewerName?: string;
  approverName?: string;
  content: string;
  revisionNote?: string;
  aiGenerated: boolean;
  aiVerified: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ActivityStateRecord {
  id: string;
  ownerId: string;
  projectId: string;
  stageNumber: number;
  code: string;
  status: ActivityStatus;
  assignee?: string;
  notes?: string;
  updatedAt?: unknown;
}

export interface GateDecisionRecord {
  id: string;
  ownerId: string;
  projectId: string;
  gateCode: GateCode;
  decision: GateDecisionValue;
  decidedBy?: string;
  rationale?: string;
  criteriaChecked: string[];
  updatedAt?: unknown;
}

export interface RiskItemRecord {
  id: string;
  ownerId: string;
  projectId: string;
  riskCode: string;
  description: string;
  category: string;
  probability: number;
  impact: number;
  score: number;
  owner?: string;
  response?: string;
  status: 'open' | 'mitigating' | 'closed' | 'accepted';
  residualRisk: number;
  stageNumber: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WbsItemRecord {
  id: string;
  ownerId: string;
  projectId: string;
  wbsCode: string;
  title: string;
  description?: string;
  owner?: string;
  durationDays: number;
  predecessors?: string;
  costBaseline: number;
  actualCost: number;
  progressPercent: number;
  deliverable?: string;
  acceptanceCriteria?: string;
  isCriticalPath: boolean;
  status: 'planned' | 'in_progress' | 'review' | 'done';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChangeRequestRecord {
  id: string;
  ownerId: string;
  projectId: string;
  crCode: string;
  title: string;
  justification: string;
  impactScope?: string;
  impactTime?: string;
  impactBudget?: string;
  impactQuality?: string;
  impactRisk?: string;
  status: 'submitted' | 'under_review' | 'approved' | 'rejected' | 'implemented';
  requestedBy?: string;
  approverName?: string;
  decisionNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StakeholderRecord {
  id: string;
  ownerId: string;
  projectId: string;
  name: string;
  role?: string;
  organization?: string;
  power: number;
  interest: number;
  engagement: 'unaware' | 'resistant' | 'neutral' | 'supportive' | 'leading';
  communicationChannel?: string;
  raciDefault: 'R' | 'A' | 'C' | 'I';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TraceabilityRecord {
  id: string;
  ownerId: string;
  projectId: string;
  reqCode: string;
  reqTitle: string;
  objCode?: string;
  objTitle?: string;
  frCode?: string;
  frTitle?: string;
  wbsCode?: string;
  delCode?: string;
  delTitle?: string;
  acCode?: string;
  acText?: string;
  kpiCode?: string;
  kpiName?: string;
  status: 'linked' | 'in_progress' | 'verified' | 'at_risk';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface KpiRecord {
  id: string;
  ownerId: string;
  projectId: string;
  kpiCode: string;
  name: string;
  definition?: string;
  formula?: string;
  unit: string;
  baseline: number;
  target: number;
  currentValue: number;
  period?: string;
  dataSource?: string;
  owner?: string;
  level: 'process' | 'project';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HypothesisRecord {
  id: string;
  ownerId: string;
  projectId: string;
  hypCode: string;
  statement: string;
  importance?: string;
  testMethod?: string;
  requiredData?: string;
  successCriterion?: string;
  actualResult?: string;
  status: 'untested' | 'testing' | 'validated' | 'invalidated';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LessonLearnedRecord {
  id: string;
  ownerId: string;
  projectId: string;
  code: string;
  stageNumber: number;
  category?: string;
  description: string;
  recommendation: string;
  owner?: string;
  createdAt?: unknown;
}

export interface AuditLogRecord {
  id: string;
  ownerId: string;
  projectId: string;
  action: string;
  entityType: string;
  entityId?: string;
  actorName?: string;
  isAiAction: boolean;
  aiLevel: AiLevel;
  summary: string;
  humanApproved: boolean;
  createdAt?: unknown;
}

export interface MethodologyVersionRecord {
  id: string;
  ownerId: string;
  versionCode: string;
  title: string;
  description?: string;
  baseVersion?: string;
  status: 'draft' | 'active' | 'archived';
  requireStrictGates: boolean;
  aiMaxLevel: 'AI-1' | 'AI-2' | 'AI-3';
  customNotes?: string;
  stageOverrides?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type WorkspaceSection =
  | 'guided'
  | 'overview'
  | 'lifecycle'
  | 'documents'
  | 'gates'
  | 'governance'
  | 'planning'
  | 'monitoring'
  | 'ai'
  | 'methodology';
