import Team from '@/models/Team';
import Project from '@/models/Project';

const ROLE_HIERARCHY = {
  ADMIN: 3,
  MANAGER: 2,
  SALES_REP: 1,
};

export function requireRole(...roles) {
  return function checkRole(payload) {
    const userRole = payload.role;
    if (!roles.includes(userRole)) {
      throw {
        status: 403,
        error: 'FORBIDDEN',
        message: `This action requires one of the following roles: ${roles.join(', ')}`,
      };
    }
  };
}

export function hasRole(payload, role) {
  return (ROLE_HIERARCHY[payload.role] || 0) >= (ROLE_HIERARCHY[role] || 0);
}

// Resolves the team-level role for a user (falls back to SALES_REP when not a member).
export async function getTeamRole(teamId, userId) {
  const team = await Team.findById(teamId).select('members').lean();
  const member = team?.members?.find(m => m.userId.toString() === userId);
  return member?.role || 'SALES_REP';
}

// Returns the Mongo filter clause that scopes leads to what the user may see in a team.
// ADMIN/MANAGER: no restriction.
// SALES_REP: must be creator OR assignee, AND the lead's project must be one the user is assigned to.
// Leads with no projectId are hidden from members (visible only to admins).
export async function getLeadAccessScope(teamId, userId, teamRole) {
  if (teamRole === 'ADMIN' || teamRole === 'MANAGER') {
    return { allowAll: true, scope: null };
  }
  const assigned = await Project.find({ teamId, 'members.userId': userId })
    .select('_id')
    .lean();
  const projectIds = assigned.map(p => p._id);
  if (projectIds.length === 0) {
    // No project assignments → nothing visible
    return { allowAll: false, scope: { _id: null }, projectIds: [] };
  }
  const scope = {
    $and: [
      { $or: [{ ownerId: userId }, { createdBy: userId }] },
      { projectId: { $in: projectIds } },
    ],
  };
  return { allowAll: false, scope, projectIds };
}

// Checks whether a user may access a specific lead document.
export function canAccessLead(lead, userId, teamRole, assignedProjectIds = []) {
  if (teamRole === 'ADMIN' || teamRole === 'MANAGER') return true;
  if (!lead.projectId) return false;
  const inProject = assignedProjectIds.some(id => id.toString() === lead.projectId.toString());
  if (!inProject) return false;
  const isOwner = lead.ownerId?.toString() === userId;
  const isCreator = lead.createdBy?.toString() === userId;
  return isOwner || isCreator;
}
