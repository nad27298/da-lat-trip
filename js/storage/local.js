import { seed } from "../data/seed.js?v=20261203-2";
import { validateBackup, validateRecord } from "../data/schema.js?v=20261203-2";

export const collections = ["activities", "places", "restaurants", "notes"];
const KEY = "dalat-trip-data-v1";
export const clone = (value) => JSON.parse(JSON.stringify(value));
export const seedBackup = () => Object.fromEntries([
  ["schemaVersion", 1],
  ...collections.map((name) => [name, clone(seed[name])])
]);

export function activityPlacement(activities, record, position) {
  let list = activities.filter((activity) => activity.dayId === record.dayId && activity.id !== record.id)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  const anchor = position === "start" || position === "end" ? -1 : list.findIndex((activity) => `after:${activity.id}` === position);
  if (position !== "start" && position !== "end" && anchor < 0) {
    throw new Error("Hoạt động tại vị trí đã chọn vừa bị xóa hoặc chuyển ngày. Hãy chọn lại vị trí.");
  }
  const index = position === "start" ? 0 : position === "end" ? list.length : anchor + 1;
  const calculate = () => {
    const before = list[index - 1];
    const after = list[index];
    const value = before && after ? (before.order + after.order) / 2 : before ? before.order + 100 : after ? after.order / 2 : 100;
    return value >= 0 && value <= 100000 && (!before || value > before.order) && (!after || value < after.order) ? value : null;
  };
  let order = calculate();
  const updates = [];
  if (order === null) {
    list = list.map((activity, index) => {
      if (activity.order === (index + 1) * 100) {
        return activity;
      }
      const updated = { ...activity, order: (index + 1) * 100, revision: activity.revision + 1 };
      validateRecord("activities", updated);
      updates.push(updated);
      return updated;
    });
    order = calculate();
  }
  if (order === null) {
    throw new Error("Chưa thể chèn vào vị trí này. Hãy chọn lại vị trí.");
  }
  return { order, updates };
}

export function localAdapter(onChange, onStatus) {
  const stored = localStorage.getItem(KEY);
  let data = stored ? validateBackup(JSON.parse(stored)) : seedBackup();
  const persist = (next) => {
    validateBackup(next);
    localStorage.setItem(KEY, JSON.stringify(next));
    data = next;
    onChange(clone(data));
  };
  const guard = (name) => {
    if (!collections.includes(name)) {
      throw new Error("Loại dữ liệu không hợp lệ.");
    }
  };
  const mutate = async (operation) => {
    onStatus({ state: "saving", message: "Đang lưu trên thiết bị…" });
    try {
      // Read again to catch changes saved by another tab.
      const latest = localStorage.getItem(KEY);
      data = latest ? validateBackup(JSON.parse(latest)) : data;
      persist(operation(clone(data)));
      onStatus({ state: "saved", message: "Đã lưu trên thiết bị này" });
    } catch (error) {
      onStatus({ state: "error", message: error.message });
      throw error;
    }
  };
  const repo = {
    mode: "local",
    get data() {
      return clone(data);
    },
    async save(name, record, expectedRevision = 0, position = null) {
      guard(name);
      return mutate((next) => {
        const index = next[name].findIndex((item) => item.id === record.id);
        const current = next[name][index];
        if ((current?.revision || 0) !== expectedRevision) {
          throw new Error("Nội dung đã thay đổi ở tab khác. Đóng form và mở lại trước khi sửa.");
        }
        const saved = { ...clone(record), revision: expectedRevision + 1 };
        if (name === "activities" && position !== null) {
          const placement = activityPlacement(next.activities, saved, position);
          saved.order = placement.order;
          placement.updates.forEach((activity) => {
            next.activities[next.activities.findIndex((item) => item.id === activity.id)] = activity;
          });
        }
        validateRecord(name, saved);
        if (index < 0) {
          next[name].push(saved);
        } else {
          next[name][index] = saved;
        }
        return next;
      });
    },
    async reorderActivities(dayId, ordered) {
      return mutate((next) => {
        const current = next.activities.filter((activity) => activity.dayId === dayId);
        if (current.length !== ordered.length || new Set(ordered.map((activity) => activity.id)).size !== ordered.length) {
          throw new Error("Danh sách trong ngày đã thay đổi. Hãy thử lại với lịch mới nhất.");
        }
        ordered.forEach((expected, index) => {
          const activity = current.find((item) => item.id === expected.id);
          if (!activity || activity.revision !== expected.revision) {
            throw new Error("Hoạt động đã thay đổi. Chưa lưu thứ tự mới; vui lòng thử lại.");
          }
          if (activity.order !== (index + 1) * 100) {
            activity.order = (index + 1) * 100;
            activity.revision += 1;
            validateRecord("activities", activity);
          }
        });
        return next;
      });
    },
    async remove(name, id, expectedRevision) {
      guard(name);
      return mutate((next) => {
        const current = next[name].find((item) => item.id === id);
        if (!current || current.revision !== expectedRevision) {
          throw new Error("Nội dung đã thay đổi. Hãy mở lại trước khi xóa.");
        }
        next[name] = next[name].filter((item) => item.id !== id);
        return next;
      });
    },
    exportData() {
      return clone(data);
    },
    async importData(backup) {
      const valid = validateBackup(clone(backup));
      return mutate(() => valid);
    },
    async resetLocal() {
      return mutate(() => seedBackup());
    },
    async seedCloud() {
      throw new Error("Firebase chưa được cấu hình. Hiện đang dùng Local Mode.");
    }
  };
  window.addEventListener("storage", (event) => {
    if (event.key === KEY && event.newValue) {
      try {
        data = validateBackup(JSON.parse(event.newValue));
        onChange(clone(data));
      } catch (error) {
        onStatus({ state: "error", message: "Dữ liệu từ tab khác không hợp lệ: " + error.message });
      }
    }
  });
  onChange(clone(data));
  onStatus({ state: "saved", message: "Local Mode · Chỉ lưu trên thiết bị này" });
  return repo;
}
