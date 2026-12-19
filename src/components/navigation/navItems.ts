import {
  Anchor,
  Bot,
  BrainCircuit,
  Building2,
  CloudLightning,
  Compass,
  Cpu,
  Eye,
  Flame,
  FlaskConical,
  Globe,
  Leaf,
  Plane,
  Radio,
  Satellite,
  Scale,
  SlidersHorizontal,
  Snowflake,
  Users,
  Waves,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { NavSectionId } from '../../types/earthos';

export interface NavItemConfig {
  id: NavSectionId;
  label: string;
  shortLabel: string;
  icon: ComponentType<{ className?: string }>;
  group: 'core' | 'domains' | 'intelligence';
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'command-center',
    label: 'COMMAND CENTER',
    shortLabel: 'CMD',
    icon: Globe,
    group: 'core',
  },
  {
    id: 'explore',
    label: 'EXPLORE EARTH',
    shortLabel: 'EXPLORE',
    icon: Compass,
    group: 'core',
  },
  {
    id: 'urbanverse',
    label: 'URBANVERSE',
    shortLabel: 'URBAN',
    icon: Building2,
    group: 'core',
  },
  {
    id: 'satellite',
    label: 'SATELLITE INTEL',
    shortLabel: 'SAT EO',
    icon: Satellite,
    group: 'core',
  },
  {
    id: 'sensorgrid',
    label: 'SENSORGRID',
    shortLabel: 'SENSORS',
    icon: Radio,
    group: 'core',
  },
  {
    id: 'predict',
    label: 'EARTHOS PREDICT',
    shortLabel: 'PREDICT',
    icon: BrainCircuit,
    group: 'core',
  },
  {
    id: 'cool',
    label: 'EARTHOS COOL',
    shortLabel: 'COOL',
    icon: Snowflake,
    group: 'core',
  },
  {
    id: 'autonomy',
    label: 'AI COMMAND',
    shortLabel: 'AGENT',
    icon: Bot,
    group: 'core',
  },
  {
    id: 'optimize',
    label: 'OPTIMIZE LAB',
    shortLabel: 'OPTIMIZE',
    icon: SlidersHorizontal,
    group: 'core',
  },
  {
    id: 'explain',
    label: 'EXPLAIN AI',
    shortLabel: 'EXPLAIN',
    icon: Eye,
    group: 'core',
  },
  {
    id: 'living-city',
    label: 'LIVING CITY',
    shortLabel: 'LIVING',
    icon: Globe,
    group: 'core',
  },
  {
    id: 'research-lab',
    label: 'RESEARCH LAB',
    shortLabel: 'RESEARCH',
    icon: FlaskConical,
    group: 'core',
  },
  {
    id: 'equity',
    label: 'EQUITY INTEL',
    shortLabel: 'EQUITY',
    icon: Scale,
    group: 'core',
  },
  {
    id: 'weather',
    label: 'WEATHER INTELLIGENCE',
    shortLabel: 'WEATHER',
    icon: CloudLightning,
    group: 'domains',
  },
  {
    id: 'disasters',
    label: 'NATURAL DISASTERS',
    shortLabel: 'DISASTERS',
    icon: Flame,
    group: 'domains',
  },
  {
    id: 'environment',
    label: 'ENVIRONMENT',
    shortLabel: 'ENVIRON',
    icon: Leaf,
    group: 'domains',
  },
  {
    id: 'population',
    label: 'POPULATION',
    shortLabel: 'POPUL',
    icon: Users,
    group: 'domains',
  },
  {
    id: 'oceans',
    label: 'OCEANS',
    shortLabel: 'OCEANS',
    icon: Waves,
    group: 'domains',
  },
  {
    id: 'air-traffic',
    label: 'AIR TRAFFIC',
    shortLabel: 'AIR',
    icon: Plane,
    group: 'domains',
  },
  {
    id: 'maritime',
    label: 'MARITIME',
    shortLabel: 'MARITIME',
    icon: Anchor,
    group: 'domains',
  },
  {
    id: 'intelligence',
    label: 'EARTH INTELLIGENCE AI',
    shortLabel: 'EARTH AI',
    icon: Cpu,
    group: 'intelligence',
  },
];
