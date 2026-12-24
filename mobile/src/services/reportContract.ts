import {isElminaPoint,ELMINA_MAP_ID} from './elminaMap';
import { isDemoPin, type DemoPin } from './demoMap';
import { parseIdentification, type Identification } from './contract';

export type User = { id: string; username: string; display_name: string; role: 'ground' | 'ecology' | 'management'; team_id?: string | null; must_change_password?: boolean };
export type Session = { token: string; user: User };
export type Extent = 'one' | 'few' | 'patch' | 'unsure';
export type ReportDetails = { site: string; landmark: string; extent: Extent; observed_on: string; notes: string; request_key: string; identify_requested?: boolean; identification_questioned?: boolean; site_id?: string | null; block_id?: string | null; latitude?: number | null; longitude?: number | null; location_mode?: 'demo_map' | 'osm' | null; map_id?: 'elmina-lakeside-v1' | null; demo_pin?: DemoPin | null };
export type FieldReport = {
  id: string; reference: string; status: 'submitted' | 'needs_info' | 'assigned' | 'closed' | 'in_progress' | 'blocked' | 'awaiting_verification' | 'follow_up' | 'completed' | 'cancelled' | 'duplicate';
  revision: number; site: string; landmark: string; extent: Extent; observed_on: string;
  notes: string; reporter_name: string; reporter_id: string; assigned_team_id: string | null;
  prediction: Identification | null; created_at: string; identification_questioned?: boolean; block_name?: string; latitude?: number; longitude?: number; location_mode?: 'demo_map' | 'osm' | null; map_id?: 'elmina-lakeside-v1' | null; demo_pin?: DemoPin | null; work_items: WorkItem[];
  photos: { id: string; kind: string; url: string; work_id?: string | null }[];
  /** Sent only to the person who reported the plant, once Management approves its removal. The date is empty if the plant may be back. */
  removal?: { species: string; removed_on: string | null } | null;
  review: null | { confirmed_species: string; notes: string; reviewer_name: string;
    assigned_team_name?: string; removal_instructions: string; replacement_species: string;
    replanting_instructions: string };
};
export const reportStatuses: Record<FieldReport['status'], string> = {
  submitted: 'Waiting for review', needs_info: 'More info needed', assigned: 'Assigned to Ecology', closed: 'Closed', in_progress: 'Work in progress', blocked: 'Problem reported', awaiting_verification: 'Work being checked', follow_up: 'Follow-up planned', completed: 'Closed', cancelled: 'Cancelled', duplicate: 'Linked duplicate',
};
export function parseReport(value: unknown): FieldReport {
  if (!value || typeof value !== 'object') throw new Error('Invalid report');
  const report = value as FieldReport;
  if (typeof report.id !== 'string' || !report.id || typeof report.reference !== 'string' ||
    !Object.prototype.hasOwnProperty.call(reportStatuses, report.status) ||
    typeof report.site !== 'string' || typeof report.landmark !== 'string' ||
    !Number.isInteger(report.revision) || report.revision < 1 || !Array.isArray(report.photos)) {
    throw new Error('Invalid report');
  }
  if (report.prediction !== null) parseIdentification(report.prediction);
  report.work_items ??= [];
  return report;
}
export function validateReportDetails(details: ReportDetails): string | null {
  if(details.location_mode==='osm'&&(details.map_id!==ELMINA_MAP_ID||!isElminaPoint(details)))return 'Pin the plant inside the Elmina Lakeside pilot area.';
  if (details.location_mode==='demo_map'&&!isDemoPin(details.demo_pin)) return 'Pin the plant location before submitting.';
  if (!details.site.trim()) return 'Add the site or block.';
  if (!details.landmark.trim()) return 'Add a nearby landmark.';
  if (details.site.trim().length > 100 || details.landmark.trim().length > 200) return 'Shorten the location details.';
  if (!['one', 'few', 'patch', 'unsure'].includes(details.extent)) return 'Choose the amount seen.';
  const date = new Date(details.observed_on + 'T00:00:00');
  const today = new Date(); today.setHours(23, 59, 59, 999);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(details.observed_on) || !Number.isFinite(date.getTime()) ||
    date.getFullYear() !== Number(details.observed_on.slice(0, 4)) ||
    date.getMonth() + 1 !== Number(details.observed_on.slice(5, 7)) ||
    date.getDate() !== Number(details.observed_on.slice(8, 10)) || date > today) {
    return 'Use a valid observation date, today or earlier (YYYY-MM-DD).';
  }
  if (details.notes.trim().length > 1200) return 'Keep your note under 1,200 characters.';
  return null;
}

export type WorkItem = {followup_of?:string;previous_work_id?:string;restoration_snapshot?:{planted_on:string;planted_species:string;quantity:number;point:Partial<FieldReport>;inspection?:InspectionPlan|null;completions:Completion[]};inspection?:InspectionPlan;inspections?:InspectionResult[];id:string; report_id:string; team_id:string; team_name:string; revision:number; status:string; work_type:string; due_on:string|null; priority:string; overdue:boolean; legacy?:boolean; requires_reassignment?:boolean; notes:string; confirmed_species:string; removal_instructions:string; replacement_species:string; replanting_instructions:string; completions:Completion[]; verification:null|{notes:string;decision:string;verified_by:string}; history:{at:string;action:string;by?:string;notes?:string}[]};
export type Completion = {replacement_condition?:'healthy'|'struggling'|'dead'|'unable';other_invasive?:'yes'|'no';finding_latitude?:number;finding_longitude?:number;revision:number;request_key:string;stage:'removal'|'replanting'|'both'|'observation';observed_on:string;notes:string;removal_complete:boolean;removed_on?:string|null;planted_on?:string|null;planted_species?:string;quantity?:number|null;regrowth?:'yes'|'no'|'unknown'|null;surviving_count?:number|null;checked_count?:number|null;planting_pending_reason?:string;suggested_species?:string;recommended_action?:'none'|'inspection'|'removal'|'replanting';removal_recommendation?:string;replacement_recommendation?:string;submitted_by?:string;submitted_at?:string;photo_ids?:string[]};
export type Notice={id:string;event_key?:string;report_id:string|null;message:string;created_at:string;read_at:string|null};
export type Catalog={sites:{id:string;name:string}[];blocks:{id:string;site_id:string;name:string}[]};
export const workNames:Record<string,string>={restoration:'Restoration',inspection:'Inspection',monitoring:'Monitoring',removal:'Removal',replanting:'Replanting',removal_replanting:'Removal & replanting',follow_up:'Follow-up'};
export function today(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}

export type InspectionPlan={brief:string;species:string;location:{kind:string;block_ids:string[];water_names?:string[]};point:{latitude:number|null;longitude:number|null;map_id?:string;location_mode?:string};source:{title:string;url:string;excerpt:string};approved_by:string;approved_at:string};
export type InspectionFinding={latitude:number;longitude:number;notes:string;photo_id?:string;status?:string};
export type InspectionSubmission={revision:number;request_key:string;outcome:'found'|'none'|'unable';observed_on:string;notes:string;findings:InspectionFinding[]};
export type InspectionResult=InspectionSubmission&{id:string;submitted_at:string;submitted_by:string;species:string;review_status:'pending'|'reviewed';review_notes?:string;reviewed_by?:string};
