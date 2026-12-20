import keycloak from "../../../lib/keycloak";
import React from "react";
import { useRouter } from "next/navigation";
import {
  Eye,
  Trash2,
  Pencil,
  Mail,
  Phone,
  User,
  CheckCircle2,
  Clock,
  XCircle,
  Sparkles,
  Check,
  Loader2,
  ChevronDown,
} from "lucide-react";
import configUrls from "../../../../configUrls";
import { useKeycloak } from "@/providers/KeycloakProvider";
const generateId = () => {
  return Date.now().toString(16) + Math.random().toString(16).substring(2, 10);
};

function usePortalCustomerPage() {
  const { profile, loadingProfile, profileError, refreshProfile } =
    useKeycloak();

  let getIsCustomer = profile?.role === "customer_g";
  let global_gender =
    profile?.gender === "" ||
    profile?.gender === "male" ||
    profile?.gender === "maile"
      ? profile?.gender
      : "female";
  console.log("profile-1111", profile);

  const [getRoles, setRoles] = React.useState<any>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("roles") || "";
    }
    return "";
  });
  const [loading, setLoading] = React.useState(true);
  const [rows, setRows] = React.useState<any[]>([]);
  const [skip, setSkip] = React.useState(0);
  const [limit, setLimit] = React.useState(10);
  const [total, setTotal] = React.useState(0);
  const [filters, setFilters] = React.useState<Record<string, string>>({
    role: "customer_g",
  });
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editingCustomer, setEditingCustomer] = React.useState<any>(null);
  const [deleteConfirmId, setDeleteConfirmId] = React.useState<string | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [subscriptions, setSubscriptions] = React.useState<any[]>([]);
  const [updatingVerifyId, setUpdatingVerifyId] = React.useState<string | null>(
    null,
  );
  const [toast, setToast] = React.useState<{
    message: string;
    type: "success" | "info" | "error";
  } | null>(null);

  const showToast = (
    message: string,
    type: "success" | "info" | "error" = "success",
  ) => {
    setToast({ message, type });
  };

  React.useEffect(() => {
    if (profile) {
      const isCustomer = profile?.role === "customer_g";
      let genderVal = profile?.gender?.toLocaleLowerCase();

      genderVal =
        genderVal === "" || genderVal === "male" || genderVal === "maile"
          ? "female"
          : "male";

      console.log("genderVal", genderVal);
      if (isCustomer) {
        setFilters((prev) => ({
          gender: genderVal + "",
          ...prev,
        }));
      }
    }
  }, [profile]);

  const router = useRouter();

  const onHandleClickCreateCustomer = () => {
    setEditingCustomer(null);
    setIsModalOpen(true);
  };

  const onHandleEditCustomer = (customer: any) => {
    setEditingCustomer(customer);
    setIsModalOpen(true);
  };

  const onSaveCustomer = async (formData: any) => {
    try {
      if (keycloak) {
        await keycloak.updateToken(30);
      }
    } catch (error) {
      console.error("Failed to refresh token before saving:", error);
    }
    const token = keycloak?.token;
    const isEdit = !!editingCustomer;
    const endpoint = isEdit
      ? configUrls?.apiUrl + "/api/customer_edit"
      : configUrls?.apiUrl + "/api/customer_create";

    if (!isEdit) {
      let dataGenerateId = generateId();
      formData.customer_id = formData.customer_id || "cid_" + dataGenerateId;
      formData.keycloakId = formData.keycloakId || dataGenerateId;
    }

    formData.whoiam_register =
      formData.whoiam_register || formData.profile_created_for || "For myself";
    formData.profile_created_for =
      formData.profile_created_for || formData.whoiam_register || "For myself";

    fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(formData),
    })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok || data.error) {
          const errorMsg =
            data.error ||
            data.message ||
            data.detail ||
            `Request failed (${r.status})`;
          throw new Error(errorMsg);
        }
        console.log(
          isEdit ? "customer_update response:" : "customer_create response:",
          data,
        );
        showToast(
          isEdit
            ? "Customer updated successfully!"
            : "Customer created successfully!",
          "success",
        );
        setIsModalOpen(false);
        loadCustomers();
      })
      .catch((e) => {
        console.error("Error saving customer:", e);
        showToast(e.message || "Failed to save customer", "error");
      });
  };

  const onDeleteCustomer = (id: string) => {
    setDeleteConfirmId(id);
  };

  const onConfirmDelete = async () => {
    if (!deleteConfirmId) return;
    setIsDeleting(true);
    try {
      if (keycloak) {
        await keycloak.updateToken(30);
      }
    } catch (error) {
      console.error("Failed to refresh token before deleting:", error);
    }
    const token = keycloak?.token;
    fetch(configUrls?.apiUrl + "/api/customer_delete", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ id: deleteConfirmId }),
    })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        setIsDeleting(false);
        setDeleteConfirmId(null);
        if (!r.ok || data.error) {
          const errorMsg =
            data.error ||
            data.message ||
            data.detail ||
            `Request failed (${r.status})`;
          throw new Error(errorMsg);
        }
        console.log("customer_delete response:", data);
        showToast("Customer deleted successfully!", "success");
        loadCustomers();
      })
      .catch((e) => {
        setIsDeleting(false);
        setDeleteConfirmId(null);
        console.error("Error deleting customer:", e);
        showToast(e.message || "Failed to delete customer", "error");
      });
  };

  const onCancelDelete = () => {
    setDeleteConfirmId(null);
  };

  const onChangeCustomerApprovalStatus = async (
    customer: any,
    newStatus: "Approved" | "Wait for approval" | "Rejected",
  ) => {
    if (!customer) return;
    const targetId = customer._id || customer.id || customer.customer_id;
    const isApproved = newStatus === "Approved";

    setUpdatingVerifyId(targetId);

    try {
      if (keycloak) {
        await keycloak.updateToken(30);
      }
    } catch (error) {
      console.error("Failed to refresh token before updating approval:", error);
    }
    const token = keycloak?.token;

    const loggedInEmail =
      profile?.email || (keycloak as any)?.tokenParsed?.email || "";

    const payload = {
      ...customer,
      public_verify: isApproved,
      manager_verified_by: isApproved ? loggedInEmail : "",
      approvalStatus: newStatus,
      public_verify_command_helper:
        newStatus === "Approved"
          ? "Verified & Approved by Manager"
          : newStatus === "Rejected"
            ? "Rejected by Manager"
            : "Pending approval",
    };

    fetch(configUrls?.apiUrl + "/api/customer_edit", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        setUpdatingVerifyId(null);
        if (!r.ok || data.error) {
          const errorMsg =
            data.error ||
            data.message ||
            data.detail ||
            `Request failed (${r.status})`;
          throw new Error(errorMsg);
        }
        showToast(
          newStatus === "Approved"
            ? `Customer "${customer.first_name || ""}" approved & publicly verified!`
            : newStatus === "Rejected"
              ? `Customer "${customer.first_name || ""}" rejected.`
              : `Customer "${customer.first_name || ""}" moved to waiting for approval.`,
          newStatus === "Approved"
            ? "success"
            : newStatus === "Rejected"
              ? "error"
              : "info",
        );
        loadCustomers();
      })
      .catch((e) => {
        setUpdatingVerifyId(null);
        console.error("Error updating approval status:", e);
        showToast(e.message || "Failed to update approval status", "error");
      });
  };

  const onToggleApproveCustomer = async (customer: any) => {
    const nextStatus =
      customer?.public_verify === true ? "Wait for approval" : "Approved";
    return onChangeCustomerApprovalStatus(customer, nextStatus);
  };

  const onHandleClickCreateManager = () => {
    const token = keycloak?.token;
    let dataGenerateId = generateId();

    const createFixture = {
      customer_id: "cid_" + dataGenerateId,
      profile_created_for: "For myself",
      whoiam_register: "For myself",
      first_name: "karthikeyan" + dataGenerateId,
      last_name: "Jobalanhn" + dataGenerateId,
      email: `karthikeyanbalan.${dataGenerateId}@gmail.com`,
      role: "manager_g",
      dob: "02-12-1999",
      gender: "female",
      phone_number: "8870688606",
      phone_code: "+91",
      district: "coimbatore",
      taluk_town: "r.spuram",
      state: "tamilnadu",
      zipcode: "641001",
      religion: "hindhu",
      caste: "bc",
      mother_tongue: "tamil",
      maritial_status: "unmarried",
      education: "ba",
      profession: "employee",
      annual_income: "10000",
      height: "5.2",
      about_self: "NA",
      partner_preference: "NA",
      subscription_type: "guest",
      subscription_view_access: 10000,
      image: [
        {
          url: `data:image/jpeg;base64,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`,
          default: true,
        },
        {
          url: `data:image/jpeg;base64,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`,
          default: false,
        },
      ],
      video: "",
      transaction: [],
      public_verify: true,
      public_verify_command_helper: "Verified via portal registration",
      email_verified: true,
      phone_verified: true,
      ambition: "Software Architect & Tech Entrepreneur",
      blood_group: "O+",
      additional_report_info: "Verified profile with clean record",
      native_place: "Coimbatore",
      current_city: "Coimbatore",
      native_place_tamil: "கோயம்புத்தூர்",
      grew_up_in: "Coimbatore",
      identity_proff: {
        url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        default: true,
      },
      health_report: {
        url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        default: true,
      },
      family_photos: [
        {
          url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
          default: true,
        },
      ],
      horoscopeDetails: {
        star: "Ashwini",
        rasi: "Mesham (Aries)",
        lagnam: "Katagam (Cancer)",
        gothram: "Siva",
        dob: "02-12-1999",
        tob: "06:30 AM",
        pob: "Coimbatore",
        dosham: "No Dosham",
        manglik: "No",
        chevvai_dosham: "No",
        rahu_ketu_dosham: "Neutral",
        jathagam: {
          url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
          default: true,
        },
      },
      familyBackground: {
        father_name: "Balan",
        father_occupation: "Business",
        mother_name: "Lakshmi",
        mother_occupation: "Homemaker",
        siblings: "1 Brother",
        siblings_details: "1 Younger Brother",
        family_type: "Nuclear",
        family_type_details: "Nuclear family residing in Coimbatore",
        family_status: "Middle Class",
        family_status_details: "Upper Middle Class",
        family_address: "R.S. Puram, Coimbatore, Tamil Nadu",
        family_values: "Traditional",
        family_values_details: "Traditional and cultural family values",
        about_family: "A loving and close-knit traditional family.",
        about_family_tamil: "அன்பான மற்றும் பாரம்பரிய குடும்பம்.",
      },
      lifeStyle: {
        diet: "Vegetarian",
        smoking: "No",
        drinking: "No",
        living_with: "Family",
        willing_to_relocate: "Yes",
        interests: "Reading, Music, Traveling",
      },
      partnerPreferencesDetails: {
        age_range: "21-26",
        age_flexible: "Flexible",
        height: "5.0 - 5.5",
        marital_status: "Unmarried",
        diet: "Vegetarian",
        smoking: "No",
        drinking: "No",
        drinking_flexible: "No",
        education: "Graduate and above",
        occupation: "Any Profession",
        income: "500000",
        religion: "hindhu",
        caste: "bc",
        caste_open: "Yes",
        location: "Tamil Nadu",
        living_setup: "Nuclear / Joint",
        values: "Traditional & Modern",
        personality: "Caring & Understanding",
        overview:
          "Looking for a well-educated, understanding and family-oriented life partner.",
      },
      keycloakId: dataGenerateId,
    };
    fetch(configUrls?.apiUrl + "/api/customer_create", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(createFixture),
    })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok || data.error) {
          const errorMsg =
            data.error ||
            data.message ||
            data.detail ||
            `Request failed (${r.status})`;
          throw new Error(errorMsg);
        }
        console.log("customer_create response:", data);
        showToast("Manager created successfully!", "success");
        loadCustomers();
      })
      .catch((e) => {
        console.error("Error creating customer:", e);
        showToast(e.message || "Failed to create manager", "error");
      });
  };
  const onHandleClickCreateClient = () => {
    const token = keycloak?.token;
    let dataGenerateId = generateId();

    //dataGenerateId
    const createFixture = {
      customer_id: "cid_" + dataGenerateId,
      profile_created_for: "For myself",
      whoiam_register: "For myself",
      first_name: "faheko2987",
      last_name: "faheko2987",
      // email: `gisipi5319@davopa.com`,
      email: `faheko2987@novelv.com`,
      phone_number: "8950589933",
      role: "customer_g",
      dob: "02-12-1999",
      gender: "male",
      phone_code: "+91",
      district: "coimbatore",
      taluk_town: "r.spuram",
      state: "tamilnadu",
      zipcode: "641001",
      religion: "hindhu",
      caste: "bc",
      mother_tongue: "tamil",
      maritial_status: "unmarried",
      education: "ba",
      profession: "employee",
      annual_income: "10000",
      height: "5.2",
      about_self: "NA",
      partner_preference: "NA",
      subscription_type: "guest",
      subscription_view_access: 10000,
      image: [
        {
          url: `data:image/jpeg;base64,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`,
          default: true,
        },
        {
          url: `data:image/jpeg;base64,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`,
          default: false,
        },
      ],
      video: "",
      transaction: [],
      public_verify: true,
      public_verify_command_helper: "Verified via portal registration",
      email_verified: true,
      phone_verified: true,
      ambition: "Software Architect & Tech Entrepreneur",
      blood_group: "O+",
      additional_report_info: "Verified profile with clean record",
      native_place: "Coimbatore",
      current_city: "Coimbatore",
      native_place_tamil: "கோயம்புத்தூர்",
      grew_up_in: "Coimbatore",
      identity_proff: {
        url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        default: true,
      },
      health_report: {
        url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        default: true,
      },
      family_photos: [
        {
          url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
          default: true,
        },
      ],
      horoscopeDetails: {
        star: "Ashwini",
        rasi: "Mesham (Aries)",
        lagnam: "Katagam (Cancer)",
        gothram: "Siva",
        dob: "02-12-1999",
        tob: "06:30 AM",
        pob: "Coimbatore",
        dosham: "No Dosham",
        manglik: "No",
        chevvai_dosham: "No",
        rahu_ketu_dosham: "Neutral",
        jathagam: {
          url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
          default: true,
        },
      },
      familyBackground: {
        father_name: "Balan",
        father_occupation: "Business",
        mother_name: "Lakshmi",
        mother_occupation: "Homemaker",
        siblings: "1 Brother",
        siblings_details: "1 Younger Brother",
        family_type: "Nuclear",
        family_type_details: "Nuclear family residing in Coimbatore",
        family_status: "Middle Class",
        family_status_details: "Upper Middle Class",
        family_address: "R.S. Puram, Coimbatore, Tamil Nadu",
        family_values: "Traditional",
        family_values_details: "Traditional and cultural family values",
        about_family: "A loving and close-knit traditional family.",
        about_family_tamil: "அன்பான மற்றும் பாரம்பரிய குடும்பம்.",
      },
      lifeStyle: {
        diet: "Vegetarian",
        smoking: "No",
        drinking: "No",
        living_with: "Family",
        willing_to_relocate: "Yes",
        interests: "Reading, Music, Traveling",
      },
      partnerPreferencesDetails: {
        age_range: "21-26",
        age_flexible: "Flexible",
        height: "5.0 - 5.5",
        marital_status: "Unmarried",
        diet: "Vegetarian",
        smoking: "No",
        drinking: "No",
        drinking_flexible: "No",
        education: "Graduate and above",
        occupation: "Any Profession",
        income: "500000",
        religion: "hindhu",
        caste: "bc",
        caste_open: "Yes",
        location: "Tamil Nadu",
        living_setup: "Nuclear / Joint",
        values: "Traditional & Modern",
        personality: "Caring & Understanding",
        overview:
          "Looking for a well-educated, understanding and family-oriented life partner.",
      },
      keycloakId: dataGenerateId,
    };
    fetch(configUrls?.apiUrl + "/api/customer_create", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(createFixture),
    })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok || data.error) {
          const errorMsg =
            data.error ||
            data.message ||
            data.detail ||
            `Request failed (${r.status})`;
          throw new Error(errorMsg);
        }
        console.log("customer_create response:", data);
        showToast("Client created successfully!", "success");
        loadCustomers();
      })
      .catch((e) => {
        console.error("Error creating customer:", e);
        showToast(e.message || "Failed to create client", "error");
      });
  };
  const onHandleClickCreateClientPublic = () => {
    const token = keycloak?.token;
    let dataGenerateId = generateId();

    const createFixture = {
      customer_id: "cid_" + dataGenerateId,
      profile_created_for: "For myself",
      whoiam_register: "For myself",
      first_name: "karthikeyan" + dataGenerateId,
      last_name: "Jobalanhn" + dataGenerateId,
      email: `karthikeyanbalan.${dataGenerateId}@gmail.com`,
      role: "customer_g",
      dob: "02-12-1999",
      gender: "male",
      phone_number: "8870688606",
      phone_code: "+91",
      district: "coimbatore",
      taluk_town: "r.spuram",
      state: "tamilnadu",
      zipcode: "641001",
      religion: "hindhu",
      caste: "bc",
      mother_tongue: "tamil",
      maritial_status: "unmarried",
      education: "ba",
      profession: "employee",
      annual_income: "10000",
      height: "5.2",
      about_self: "NA",
      partner_preference: "NA",
      subscription_type: "guest",
      subscription_view_access: 4,
      image: [
        {
          url: `data:image/jpeg;base64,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`,
          default: true,
        },
        {
          url: `data:image/jpeg;base64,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`,
          default: false,
        },
      ],
      video: "",
      transaction: [],
      public_verify: true,
      public_verify_command_helper: "Verified via portal registration",
      email_verified: true,
      phone_verified: true,
      ambition: "Software Architect & Tech Entrepreneur",
      blood_group: "O+",
      additional_report_info: "Verified profile with clean record",
      native_place: "Coimbatore",
      current_city: "Coimbatore",
      native_place_tamil: "கோயம்புத்தூர்",
      grew_up_in: "Coimbatore",
      identity_proff: {
        url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        default: true,
      },
      health_report: {
        url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        default: true,
      },
      family_photos: [
        {
          url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
          default: true,
        },
      ],
      horoscopeDetails: {
        star: "Ashwini",
        rasi: "Mesham (Aries)",
        lagnam: "Katagam (Cancer)",
        gothram: "Siva",
        dob: "02-12-1999",
        tob: "06:30 AM",
        pob: "Coimbatore",
        dosham: "No Dosham",
        manglik: "No",
        chevvai_dosham: "No",
        rahu_ketu_dosham: "Neutral",
        jathagam: {
          url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
          default: true,
        },
      },
      familyBackground: {
        father_name: "Balan",
        father_occupation: "Business",
        mother_name: "Lakshmi",
        mother_occupation: "Homemaker",
        siblings: "1 Brother",
        siblings_details: "1 Younger Brother",
        family_type: "Nuclear",
        family_type_details: "Nuclear family residing in Coimbatore",
        family_status: "Middle Class",
        family_status_details: "Upper Middle Class",
        family_address: "R.S. Puram, Coimbatore, Tamil Nadu",
        family_values: "Traditional",
        family_values_details: "Traditional and cultural family values",
        about_family: "A loving and close-knit traditional family.",
        about_family_tamil: "அன்பான மற்றும் பாரம்பரிய குடும்பம்.",
      },
      lifeStyle: {
        diet: "Vegetarian",
        smoking: "No",
        drinking: "No",
        living_with: "Family",
        willing_to_relocate: "Yes",
        interests: "Reading, Music, Traveling",
      },
      partnerPreferencesDetails: {
        age_range: "21-26",
        age_flexible: "Flexible",
        height: "5.0 - 5.5",
        marital_status: "Unmarried",
        diet: "Vegetarian",
        smoking: "No",
        drinking: "No",
        drinking_flexible: "No",
        education: "Graduate and above",
        occupation: "Any Profession",
        income: "500000",
        religion: "hindhu",
        caste: "bc",
        caste_open: "Yes",
        location: "Tamil Nadu",
        living_setup: "Nuclear / Joint",
        values: "Traditional & Modern",
        personality: "Caring & Understanding",
        overview:
          "Looking for a well-educated, understanding and family-oriented life partner.",
      },
      keycloakId: dataGenerateId,
    };
    fetch(configUrls?.apiUrl + "/api/public/customer_create", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(createFixture),
    })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok || data.error) {
          const errorMsg =
            data.error ||
            data.message ||
            data.detail ||
            `Request failed (${r.status})`;
          throw new Error(errorMsg);
        }
        console.log("customer_create response:", data);
        showToast("Public client created successfully!", "success");
        loadCustomers();
      })
      .catch((e) => {
        console.error("Error creating customer:", e);
        showToast(e.message || "Failed to create client publicly", "error");
      });
  };

  const getSubscriptionListAPI = () => {
    const endpoint = keycloak.authenticated
      ? "/api/subscriptions"
      : "/api/public/subscriptions";
    const headers: any = { "Content-Type": "application/json" };
    if (keycloak.authenticated && keycloak?.token) {
      headers.Authorization = `Bearer ${keycloak.token}`;
    }
    fetch(configUrls?.apiUrl + endpoint, {
      method: "GET",
      headers,
    })
      .then((r) => r.json())
      .then((data) => {
        console.log("subscription data response:", data);
        const list = Array.isArray(data) ? data : data?.data || [];
        setSubscriptions(list);
      })
      .catch((e) => console.error("Error fetching subscription:", e));
  };

  const getCustomerListAPI = () => {
    setLoading(true);
    if (keycloak.authenticated) {
      const token = keycloak?.token;
      const tokenParsed: any = keycloak.tokenParsed;
      let roles: any = tokenParsed?.realm_access?.roles;
      roles = roles.filter(
        (itm: any) => itm === "manager_g" || itm === "customer_g",
      );
      roles = roles.length > 0 ? roles[0] : "no_roles";
      fetch(configUrls?.apiUrl + "/api/customer_list", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customer_type: roles?.includes("customer"),
          skip,
          limit,
          filters,
        }),
      })
        .then((r) => r.json())
        .then((data) => {
          setLoading(false);

          let dataKit = data?.data;
          dataKit = dataKit.map((itm: any) => {
            let status = "Wait for approval";
            if (
              itm?.public_verify === true ||
              itm?.approvalStatus === "Approved"
            ) {
              status = "Approved";
            } else if (
              itm?.approvalStatus === "Rejected" ||
              itm?.approval_status === "Rejected" ||
              itm?.public_verify_command_helper
                ?.toLowerCase()
                ?.includes("reject")
            ) {
              status = "Rejected";
            } else if (itm?.approvalStatus) {
              status = itm.approvalStatus;
            }
            return {
              ...itm,
              approvalStatus: status,
            };
          });
          setRows(dataKit);
          setTotal(data?.total || 0);
          console.log("customer_list data response:", data);
        })
        .catch((e) => {
          setLoading(false);
          setRows([]);
          setTotal(0);
          console.error("Error fetching customer_list:", e);
        });
    }
  };

  const getSendMailAPI = () => {
    if (keycloak.authenticated) {
      const tokenParsed: any = keycloak.tokenParsed;
      let roles: any = tokenParsed?.realm_access?.roles;
      roles = roles.filter(
        (itm: any) =>
          itm === "manager_g" ||
          itm === "customer_g" ||
          itm === "assit_g" ||
          itm === "assist_g",
      );
      roles = roles.length > 0 ? roles[0] : "customer_g";
      setRoles(roles);
      localStorage.setItem("roles", roles || "");
      localStorage.setItem("token", keycloak?.token || "");
      const token = keycloak?.token;
      fetch(configUrls?.apiUrl + "/api/send-email", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          to: "support@soulconect.com",
          subject: "Hello BK!",
          message: "this email is sent from SoulConect Portal",
        }),
      })
        .then((r) => r.json())
        .then((data) => console.log("customer_list data response:", data))
        .catch((e) => console.error("Error fetching customer_list:", e));
    }
  };

  const getReadyRoleValue = () => {
    if (keycloak.authenticated) {
      const tokenParsed: any = keycloak.tokenParsed;
      let roles: any = tokenParsed?.realm_access?.roles;
      roles = roles.filter(
        (itm: any) =>
          itm === "manager_g" ||
          itm === "customer_g" ||
          itm === "assit_g" ||
          itm === "assist_g",
      );
      roles = roles.length > 0 ? roles[0] : "no_roles";
      setRoles(roles);
      localStorage.setItem("roles", roles || "");
      localStorage.setItem("token", keycloak?.token || "");
    }
  };

  const currentRole = getRoles || profile?.role || "";
  const isManager = currentRole?.includes("manager");
  const isAssist =
    currentRole?.includes("assit") ||
    currentRole?.includes("assist") ||
    (!isManager && !currentRole?.includes("customer"));

  const columns = [
    {
      key: "name",
      label: "Name / Gender",
      isFilterable: true,
      render: (row: any) => {
        const first = (row.first_name || row.firstName || "").trim();
        const last = (row.last_name || row.lastName || "").trim();
        const fullName = [first, last].filter(Boolean).join(" ") || "-";
        const initial = (first || last || "C").charAt(0).toUpperCase();
        const g = (row.gender || "").toLowerCase();
        const isFemale = g === "female";
        const isMale = g === "male" || g === "maile";
        const genderLabel = row.gender
          ? row.gender.charAt(0).toUpperCase() + row.gender.slice(1)
          : "-";

        return (
          <div className="flex items-center gap-2.5 min-w-[180px]">
            <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-violet-500 to-indigo-500 text-white font-semibold text-xs flex items-center justify-center shadow-xs shrink-0">
              {initial}
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-semibold text-slate-800 truncate">
                {fullName}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold border w-fit ${
                  isFemale
                    ? "bg-rose-50 text-rose-700 border-rose-200/70"
                    : isMale
                      ? "bg-blue-50 text-blue-700 border-blue-200/70"
                      : "bg-slate-50 text-slate-700 border-slate-200"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isFemale
                      ? "bg-rose-500"
                      : isMale
                        ? "bg-blue-500"
                        : "bg-slate-400"
                  }`}
                ></span>
                {genderLabel}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: "email",
      label: "Email",
      isFilterable: true,
      render: (row: any) => (
        <div className="flex items-center gap-1.5 text-slate-600 font-mono text-xs">
          <Mail size={13} className="text-slate-400 shrink-0" />
          <span>{row.email || "-"}</span>
        </div>
      ),
    },
    {
      key: "phone_number",
      label: "Phone Number",
      isFilterable: true,
      render: (row: any) => {
        const phone = row.phone_number || row.phone || row.mobile;
        const code = row.phone_code ? `${row.phone_code} ` : "";
        return (
          <div className="flex items-center gap-1.5 text-slate-600 font-mono text-xs whitespace-nowrap">
            <Phone size={13} className="text-slate-400 shrink-0" />
            <span>{phone ? `${code}${phone}` : "-"}</span>
          </div>
        );
      },
    },
    ...(isManager || isAssist
      ? [
          {
            key: "assit_verified_by",
            label: "Public Verified By",
            isFilterable: true,
            render: (row: any) => {
              const isManagerVerified = row.public_verify === true;
              const isAssistVerified =
                row.assit_public_verify === true ||
                Boolean(row.assit_verified_by || row.assit_email);

              const managerEmail =
                row.manager_verified_by ||
                (isManagerVerified ? row.modifiedByemail : "") ||
                "";
              const assistEmail =
                row.assit_verified_by || row.assit_email || "";

              const loggedInUserEmail = (
                profile?.email ||
                keycloak?.tokenParsed?.email ||
                ""
              )
                .toLowerCase()
                .trim();

              const renderVerifier = (roleLabel: string, emailStr?: string) => {
                const cleaned = (emailStr || "").trim();
                const isSelf =
                  Boolean(loggedInUserEmail) &&
                  Boolean(cleaned) &&
                  cleaned.toLowerCase() === loggedInUserEmail;
                const isManagerRole = roleLabel
                  .toLowerCase()
                  .includes("manager");

                return (
                  <div className="flex items-center gap-1 text-[11px] leading-tight">
                    <span
                      className={`font-semibold ${
                        isManagerRole ? "text-indigo-600" : "text-teal-600"
                      }`}
                    >
                      {roleLabel}:
                    </span>
                    {isSelf ? (
                      <span className="font-semibold text-violet-700 bg-violet-50 border border-violet-200/80 px-1.5 py-0.5 rounded text-[10px]">
                        My self
                      </span>
                    ) : cleaned ? (
                      <span
                        className="text-slate-600 font-mono truncate max-w-[150px]"
                        title={cleaned}
                      >
                        {cleaned}
                      </span>
                    ) : (
                      <span className="text-slate-400 italic">Verified</span>
                    )}
                  </div>
                );
              };

              return (
                <div className="flex flex-col gap-1.5">
                  {isManagerVerified ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border w-fit bg-emerald-50 text-emerald-700 border-emerald-200/80">
                      <CheckCircle2
                        size={13}
                        className="text-emerald-600 shrink-0"
                      />
                      <span>Verified</span>
                    </span>
                  ) : isAssistVerified ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border w-fit bg-teal-50 text-teal-700 border-teal-200/80">
                      <CheckCircle2
                        size={13}
                        className="text-teal-600 shrink-0"
                      />
                      <span>Assit Verified</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border w-fit bg-slate-50 text-slate-600 border-slate-200">
                      <Clock size={13} className="text-slate-400 shrink-0" />
                      <span>Not Verified</span>
                    </span>
                  )}

                  {(isManagerVerified || isAssistVerified) && (
                    <div className="flex flex-col gap-0.5">
                      {isManagerVerified &&
                        renderVerifier("Manager", managerEmail)}
                      {isAssistVerified && renderVerifier("Assit", assistEmail)}
                    </div>
                  )}
                </div>
              );
            },
          },
        ]
      : []),
    {
      key: "approvalStatus",
      label: "Approval Status",
      isFilterable: false,
      render: (row: any) => {
        let status =
          row.approvalStatus ||
          (row.public_verify === true ? "Approved" : "Wait for approval");
        if (
          row.public_verify === false &&
          (row.approvalStatus === "Rejected" ||
            row.public_verify_command_helper?.toLowerCase()?.includes("reject"))
        ) {
          status = "Rejected";
        }

        const isApproved = status === "Approved" || row.public_verify === true;
        const isRejected = status === "Rejected";
        const isPending = !isApproved && !isRejected;

        const rowId = row._id || row.id || row.customer_id;
        const isUpdating = updatingVerifyId === rowId;

        if (isUpdating) {
          return (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200 animate-pulse">
              <Loader2
                size={13}
                className="animate-spin text-slate-500 shrink-0"
              />
              <span>Updating...</span>
            </span>
          );
        }

        const isManager = getRoles?.includes("manager");

        if (isManager) {
          const currentVal = isApproved
            ? "Approved"
            : isRejected
              ? "Rejected"
              : "Wait for approval";

          return (
            <div className="relative inline-flex items-center">
              <select
                value={currentVal}
                onChange={(e) =>
                  onChangeCustomerApprovalStatus(
                    row,
                    e.target.value as
                      | "Approved"
                      | "Wait for approval"
                      | "Rejected",
                  )
                }
                title="Change Approval Status"
                className={`appearance-none outline-none font-semibold text-xs rounded-lg px-2.5 py-1 pr-7 border transition-all cursor-pointer shadow-2xs ${
                  isApproved
                    ? "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100"
                    : isRejected
                      ? "bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100"
                      : "bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100"
                }`}
              >
                <option
                  value="Approved"
                  className="bg-white text-emerald-700 font-semibold py-1"
                >
                  ✓ Approved
                </option>
                <option
                  value="Wait for approval"
                  className="bg-white text-amber-700 font-semibold py-1"
                >
                  ⏳ Waiting for approval
                </option>
                <option
                  value="Rejected"
                  className="bg-white text-rose-700 font-semibold py-1"
                >
                  ✕ Rejected
                </option>
              </select>
              <ChevronDown
                size={13}
                className={`absolute right-2.5 pointer-events-none ${
                  isApproved
                    ? "text-emerald-600"
                    : isRejected
                      ? "text-rose-600"
                      : "text-amber-600"
                }`}
              />
            </div>
          );
        }

        {
          /* NON-MANAGER VIEW */
        }
        return (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
              isApproved
                ? "bg-emerald-50 text-emerald-700 border-emerald-200/80"
                : isRejected
                  ? "bg-rose-50 text-rose-700 border-rose-200/80"
                  : "bg-amber-50 text-amber-700 border-amber-200/80"
            }`}
          >
            {isApproved ? (
              <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
            ) : isRejected ? (
              <XCircle size={13} className="text-rose-500 shrink-0" />
            ) : (
              <Clock size={13} className="text-amber-500 shrink-0" />
            )}
            {status}
          </span>
        );
      },
    },
    {
      key: "subscription_type",
      label: "Subscription Type",
      isFilterable: true,
      render: (row: any) => {
        const directName =
          row.subscription_type_name ||
          row.subscription_name ||
          row.subscription_details?.name ||
          row.subscription_details?.title ||
          row.subscription_details?.type ||
          row.subscription_plan?.name ||
          row.plan_name;

        const rawVal =
          row.subscription_type ||
          row.subscription_id ||
          row.subscription ||
          "guest";

        let subName = "guest";

        if (
          directName &&
          typeof directName === "string" &&
          !/^[0-9a-fA-F]{24}$/.test(directName.trim())
        ) {
          subName = directName;
        } else if (typeof rawVal === "string") {
          const matched = subscriptions.find(
            (s: any) =>
              (s._id && String(s._id) === String(rawVal)) ||
              (s.id && String(s.id) === String(rawVal)) ||
              (s.type &&
                String(s.type).toLowerCase() ===
                  String(rawVal).toLowerCase()) ||
              (s.name &&
                String(s.name).toLowerCase() === String(rawVal).toLowerCase()),
          );

          if (matched) {
            subName =
              matched.name ||
              matched.title ||
              matched.plan_name ||
              matched.type ||
              rawVal;
          } else if (!/^[0-9a-fA-F]{24}$/.test(rawVal.trim())) {
            subName = rawVal;
          }
        }

        const subLower = subName.toLowerCase();
        const isPremium =
          subLower !== "guest" && subLower !== "" && subLower !== "free";
        return (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
              isPremium
                ? "bg-purple-50 text-purple-700 border-purple-200/80"
                : "bg-slate-100 text-slate-700 border-slate-200"
            }`}
          >
            {isPremium && <Sparkles size={11} className="text-purple-600" />}
            {subName}
          </span>
        );
      },
    },
    {
      key: "action",
      label: "Action",
      isFilterable: false,
      render: (row: any) => (
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onHandleEditCustomer(row)}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-violet-50 text-violet-700 hover:bg-violet-100 font-semibold text-xs transition-colors cursor-pointer"
            title="Edit Customer"
          >
            <Pencil size={13} />
            <span>Edit</span>
          </button>
          <button
            onClick={() => router.push(`/portal/customer_detail?id=${row._id}`)}
            className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition-colors cursor-pointer"
            title="View Details"
          >
            <Eye size={15} />
          </button>
          {getRoles?.includes("manager") && (
            <button
              onClick={() => onDeleteCustomer(row._id)}
              className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 hover:text-rose-800 transition-colors cursor-pointer"
              title="Delete Customer"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      ),
    },
  ];

  const loadCustomers = async () => {
    setLoading(true);

    // API Call
    // const response = await axios.post("/customers", {
    //   skip,
    //   limit,
    //   filters,
    // });

    // Demo Data
    // const data = Array.from({ length: limit }, (_, i) => ({
    //   id: skip + i + 1,
    //   name: `Customer ${skip + i + 1}`,
    //   email: `customer${skip + i + 1}@mail.com`,
    //   status: i % 2 === 0 ? "ACTIVE" : "INACTIVE",
    // }));

    // setRows(data);
    // setTotal(125);

    getCustomerListAPI();

    setLoading(false);
  };

  const handleFilterChange = (key: string, value: string) => {
    setSkip(0);

    setFilters((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  React.useEffect(() => {
    getSubscriptionListAPI();
    getReadyRoleValue();
    // getSendMailAPI();
  }, []);

  React.useEffect(() => {
    if (getIsCustomer) {
      if (filters?.gender?.length > 0) {
        loadCustomers();
      }
    } else {
      loadCustomers();
    }
  }, [skip, limit, filters]);

  return {
    getRoles,
    setRoles,
    loading,
    setLoading,
    rows,
    setRows,
    skip,
    setSkip,
    limit,
    setLimit,
    total,
    setTotal,
    filters,
    setFilters,
    isModalOpen,
    setIsModalOpen,
    editingCustomer,
    setEditingCustomer,
    // navigate,
    onHandleClickCreateCustomer,
    onHandleEditCustomer,
    onSaveCustomer,
    onDeleteCustomer,
    deleteConfirmId,
    setDeleteConfirmId,
    isDeleting,
    onConfirmDelete,
    onCancelDelete,
    onHandleClickCreateManager,
    subscriptions,
    getSubscriptionListAPI,
    getCustomerListAPI,
    getSendMailAPI,
    getReadyRoleValue,
    columns,
    loadCustomers,
    handleFilterChange,
    onHandleClickCreateClient,
    onHandleClickCreateClientPublic,
    onToggleApproveCustomer,
    onChangeCustomerApprovalStatus,
    updatingVerifyId,
    toast,
    setToast,
  };
}

export default usePortalCustomerPage;
