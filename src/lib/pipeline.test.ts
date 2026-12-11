import { describe, expect, it } from 'vitest';
import { PIPELINE_STAGES, canRoleOpenProject, canRoleSeeProject, pipelineStage, stageIndex } from './pipeline';

describe('pipelineStage', () => {
  it('follows the six stages of the proposal, like ClipProject.getPipelineStatus', () => {
    expect(PIPELINE_STAGES.map((s) => s.id)).toEqual(['DRAFT', 'SCRIPT_REVIEW', 'APPROVED', 'IN_PRODUCTION', 'CLIP_REVIEW', 'PUBLISHED']);
    expect(pipelineStage({ scriptStatus: 'DRAFT', videoStatus: 'NOT_RENDERED' })).toBe('DRAFT');
    expect(pipelineStage({ scriptStatus: 'CHANGE_REQUESTED', videoStatus: 'NOT_RENDERED' })).toBe('DRAFT');
    expect(pipelineStage({ scriptStatus: 'IN_REVIEW', videoStatus: 'NOT_RENDERED' })).toBe('SCRIPT_REVIEW');
    expect(pipelineStage({ scriptStatus: 'APPROVED', videoStatus: 'NOT_RENDERED' })).toBe('APPROVED');
    expect(pipelineStage({ scriptStatus: 'APPROVED', videoStatus: 'RENDERING' })).toBe('IN_PRODUCTION');
    expect(pipelineStage({ scriptStatus: 'APPROVED', videoStatus: 'IN_QA' })).toBe('CLIP_REVIEW');
    expect(pipelineStage({ scriptStatus: 'APPROVED', videoStatus: 'APPROVED' })).toBe('CLIP_REVIEW');
    expect(pipelineStage({ scriptStatus: 'APPROVED', videoStatus: 'PUBLISHED' })).toBe('PUBLISHED');
  });

  it('BR-NEW-E: a withdrawn clip reads as WITHDRAWN, past every step, and stays visible to the team', () => {
    const withdrawn = { scriptStatus: 'APPROVED' as const, videoStatus: 'WITHDRAWN' as const };
    expect(pipelineStage(withdrawn)).toBe('WITHDRAWN');
    expect(stageIndex('WITHDRAWN')).toBe(PIPELINE_STAGES.length);
    expect(canRoleSeeProject('producer', withdrawn)).toBe(true);
    expect(canRoleSeeProject('reviewer', withdrawn)).toBe(true);
  });

  it('lets a reviewer open a returned script but not an unsubmitted draft', () => {
    const returned = { scriptStatus: 'CHANGE_REQUESTED' as const, videoStatus: 'NOT_RENDERED' as const };
    const draft = { scriptStatus: 'DRAFT' as const, videoStatus: 'NOT_RENDERED' as const };
    expect(canRoleSeeProject('reviewer', returned)).toBe(true);
    expect(canRoleOpenProject('reviewer', returned).allowed).toBe(true);
    expect(canRoleOpenProject('reviewer', draft).allowed).toBe(false);
    expect(canRoleOpenProject('producer', returned).allowed).toBe(false);
  });

  it('keeps drafts on the reviewer and producer boards so they can ask to join, without opening them', () => {
    const draft = { scriptStatus: 'DRAFT' as const, videoStatus: 'NOT_RENDERED' as const };
    expect(canRoleSeeProject('reviewer', draft)).toBe(true);
    expect(canRoleSeeProject('producer', draft)).toBe(true);
    expect(canRoleOpenProject('producer', draft).allowed).toBe(false);
  });
});
