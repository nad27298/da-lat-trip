import { seed } from "../data/seed.js?v=20261203-4";
import { validateBackup, validateRecord } from "../data/schema.js?v=20261203-4";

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
  const readState = (value) => {
    const parsed = JSON.parse(value);
    const backup = parsed.generation && parsed.backup ? parsed.backup : parsed;
    return { generation: backup === parsed ? "legacy" : parsed.generation, backup: validateBackup(backup) };
  };
  const stored = localStorage.getItem(KEY);
  const initial = stored ? readState(stored) : { generation: "legacy", backup: seedBackup() };
  let data = initial.backup;
  let generation = initial.generation;
  const persist = (next, nextGeneration) => {
    validateBackup(next);
    localStorage.setItem(KEY, JSON.stringify({ generation: nextGeneration, backup: next }));
    data = next;
    generation = nextGeneration;
    onChange(clone(data));
  };
  const guard = (name) => {
    if (!collections.includes(name)) {
      throw new Error("Loại dữ liệu không hợp lệ.");
    }
  };
  const mutate = async (operation, expectedGeneration = generation, replace = false) => {
    onStatus({ state: "saving", message: "Đang lưu trên thiết bị…" });
    try {
      if (!navigator.locks?.request) {
        throw new Error("Trình duyệt chưa hỗ trợ khóa ghi an toàn giữa các tab. Hãy dùng trình duyệt mới qua HTTPS hoặc localhost để lưu Local Mode.");
      }
      await navigator.locks.request(KEY, { mode: "exclusive" }, () => {
        // Read and write under the same cross-tab lock, including revision checks.
        const latest = localStorage.getItem(KEY);
        if (latest) {
          const current = readState(latest);
          const replaced = generation !== current.generation;
          data = current.backup;
          generation = current.generation;
          if (replaced) {
            onChange(clone(data));
          }
        }
        if (generation !== expectedGeneration) {
          throw new Error("Dữ liệu local đã được import/reset. Nội dung form vẫn được giữ; hãy đóng và mở lại form trước khi lưu.");
        }
        persist(operation(clone(data)), replace ? crypto.randomUUID() : generation);
      });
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
    get generation() {
      return generation;
    },
    async save(name, record, expectedRevision = 0, position = null, expectedGeneration = generation) {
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
      }, expectedGeneration);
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
      return mutate(() => valid, generation, true);
    },
    async resetLocal() {
      return mutate(() => seedBackup(), generation, true);
    },
    async seedCloud() {
      throw new Error("Firebase chưa được cấu hình. Hiện đang dùng Local Mode.");
    }
  };
  window.addEventListener("storage", (event) => {
    if (event.key === KEY && event.newValue) {
      try {
        // A queued event may describe an older write than the current stored value.
        const latest = localStorage.getItem(KEY);
        if (!latest) {
          return;
        }
        const current = readState(latest);
        data = current.backup;
        generation = current.generation;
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
