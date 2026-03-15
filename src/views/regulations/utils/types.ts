export interface RegulationFormProps {
  id?: number;
  title: string;
  category: string;
  level: string;
  docNumber: string;
  issueOrg: string;
  issueDate: string;
  effectDate: string;
  status: number;
  summary: string;
  content: string;
  attachUrl: string;
  attachName?: string;
  dept_id?: number;
  dept_name?: string;
}

export interface FormProps {
  formInline: RegulationFormProps;
  isAdmin: boolean;
  deptId?: number;
}

export const LEVELS = ['国家级', '省级', '部门规章', '行业标准', '国家标准', '企业标准'];

export const CATEGORIES = [
  '安全生产', '瓦斯防治', '顶板管理', '防治水', '通风管理',
  '机电管理', '运输管理', '应急救援', '事故预防', '职业健康', '其他'
];

export const STATUS_MAP: Record<number, { label: string; type: string }> = {
  1: { label: '有效', type: 'success' },
  0: { label: '废止', type: 'danger' },
  2: { label: '修订中', type: 'warning' }
};
