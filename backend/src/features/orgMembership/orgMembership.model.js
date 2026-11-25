import mongoose from 'mongoose';
import '../organization/organization.model.js';
import '../user/user.model.js';
import '../role/role.model.js';
import '../villa/villa.model.js';

const orgMembershipSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    orgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    roleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Role',
      required: false,
    },
    roleIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Role',
      }
    ],
    // Deprecated: Use units array instead. Kept for backward compatibility.
    villaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Villa',
      required: false,
      default: null,
    },
    // Deprecated: Use units array instead. Kept for backward compatibility.
    residentType: {
      type: String,
      default: 'None',
    },
    units: [
      {
        villaId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Villa',
          required: true,
        },
        residentType: {
          type: String,
          default: 'None',
        },
      }
    ],
    // Role-based assignments/scopes for this member within the organization
    assignments: [
      {
        roleName: {
          type: String,
          trim: true,
        },
        roleId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Role',
          default: null,
        },
        assignmentType: {
          type: String,
          enum: ['villa', 'gate', 'facility', 'general'],
          default: 'general',
        },
        entityId: {
          type: mongoose.Schema.Types.ObjectId,
          default: null,
        },
        name: {
          type: String,
          required: true,
          trim: true,
        },
        metadata: {
          type: mongoose.Schema.Types.Mixed,
          default: {},
        },
      }
    ],
    status: {
      type: String,
      enum: ['Pending', 'Active', 'Rejected'],
      default: 'Pending',
    },
  },
  {
    timestamps: true,
  }
);

orgMembershipSchema.index({ userId: 1, orgId: 1 }, { unique: true });

export const OrgMembership = mongoose.models.OrgMembership || mongoose.model('OrgMembership', orgMembershipSchema);
export default OrgMembership;
