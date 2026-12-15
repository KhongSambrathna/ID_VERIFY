const mongoose = require("mongoose");

const assignmentSchema = new mongoose.Schema(
  {
    team: { type: String, required: true },
    role: {
      type: String,
      enum: ["PLAYER", "ASSISTAN COACH", "HEAD COACH", "TECHNICAL", "MEDIC"],
      default: "PLAYER",
    },
    approvalStatus: {
      type: String,
      enum: ["pending", "approved"],
      default: "approved",
    },
    everApproved: { type: Boolean, default: false },
    pendingRemoval: { type: Boolean, default: false },
    fees: {
      type: [
        new mongoose.Schema(
          {
            amount: { type: Number, required: true, min: 0 },
            note: { type: String, default: "" },
          },
          { timestamps: true }
        ),
      ],
      default: [],
    },
    jerseyNumber: { type: Number, min: 0, max: 99, default: null },
    conductStatus: {
      type: String,
      enum: ["normal", "warning", "banned"],
      default: "normal",
    },
    conductNotes: {
      type: [
        new mongoose.Schema(
          {
            text: { type: String, required: true },
            status: {
              type: String,
              enum: ["note", "warning", "banned", "normal"],
              default: "note",
            },
          },
          { timestamps: true }
        ),
      ],
      default: [],
    },
  },
  { timestamps: true }
);

const athleteSchema = new mongoose.Schema(
  {
    verifyId: {
      type: String,
      unique: true,
    },
    fullName: { type: String, required: true },
    khmerName: { type: String },
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ["male", "female", "other"] },
    address: { type: String },
    addressCode: { type: String, default: null },
    facebookProfileUrl: { type: String, default: null, trim: true },
    assignments: { type: [assignmentSchema], default: [] },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    photoUrl: { type: String },
    photoPublicId: { type: String },
    pendingPhotoUrl: { type: String, default: null },
    pendingPhotoPublicId: { type: String, default: null },
    pendingChanges: { type: mongoose.Schema.Types.Mixed, default: null },
    supportingDocuments: [
      {
        label: { type: String },
        fileUrl: { type: String },
        publicId: { type: String },
        resourceType: { type: String, default: "image" },
      },
    ],
    status: {
      type: String,
      enum: ["unverified", "verified"],
      default: "unverified",
    },
    qrCodeUrl: { type: String },
    qrCodePublicId: { type: String },
    lastVerifiedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin" },
    placeOfBirth: { type: String, trim: true, default: "" },
    schoolStudentId: { type: String, default: null, index: true },
    schoolSnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    schoolSyncedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Athlete", athleteSchema);
