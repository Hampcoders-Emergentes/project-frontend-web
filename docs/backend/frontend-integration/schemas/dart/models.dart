// ElectroLink models used by the worker app. Not compiled as part of this repository.
// Enum-like values stay Strings so unknown values never break parsing.
class WorkerSession {
  WorkerSession.fromJson(Map<String, dynamic> j)
      : userId = j['userId'] as String,
        fullName = j['fullName'] as String,
        storeId = j['storeId'] as String,
        token = j['token'] as String,
        refreshToken = j['refreshToken'] as String;
  final String userId, fullName, storeId, token, refreshToken;
}

class WorkerRef {
  WorkerRef.fromJson(Map<String, dynamic> j)
      : workerCode = j['workerCode'] as String,
        workerName = j['workerName'] as String;
  final String workerCode, workerName;
}

class Alert {
  Alert.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        equipmentId = j['equipmentId'] as String,
        anomalyType = j['anomalyType'] as String,
        severity = j['severity'] as String,
        status = j['status'] as String,
        source = j['source'] as String,
        isCriticalLeakage = j['isCriticalLeakage'] as bool,
        capturedAtUtc = DateTime.parse(j['capturedAtUtc'] as String),
        createdAtUtc = DateTime.parse(j['createdAtUtc'] as String),
        reportCategory = j['reportCategory'] as String?,
        description = j['description'] as String?,
        reportedBy = j['reportedBy'] == null ? null : WorkerRef.fromJson(j['reportedBy'] as Map<String, dynamic>),
        sequence = (j['sequence'] as num).toInt(),
        repeatCount = (j['repeatCount'] as num? ?? 0).toInt(),
        lastDetectedAtUtc = j['lastDetectedAtUtc'] == null ? null : DateTime.parse(j['lastDetectedAtUtc'] as String),
        attachedReports = ((j['attachedReports'] as List?) ?? const [])
            .map((r) => AttachedReport.fromJson(r as Map<String, dynamic>))
            .toList();
  final String id, equipmentId, anomalyType, severity, status, source;
  final bool isCriticalLeakage;
  final DateTime capturedAtUtc, createdAtUtc;
  final String? reportCategory, description;
  final WorkerRef? reportedBy;
  final int sequence;
  /// Later detections folded into this active alert during the cooldown (0 = none).
  final int repeatCount;
  /// Capture time of the latest folded detection, or null.
  final DateTime? lastDetectedAtUtc;
  /// Further staff reports attached to a manual incident, oldest first.
  final List<AttachedReport> attachedReports;
}

class AttachedReport {
  AttachedReport.fromJson(Map<String, dynamic> j)
      : category = j['category'] as String,
        description = j['description'] as String,
        reportedBy = j['reportedBy'] == null ? null : WorkerRef.fromJson(j['reportedBy'] as Map<String, dynamic>),
        reportedAtUtc = DateTime.parse(j['reportedAtUtc'] as String);
  final String category, description;
  final WorkerRef? reportedBy;
  final DateTime reportedAtUtc;
}

/// GET /api/v1/workers/me/equipment item.
class WorkerEquipment {
  WorkerEquipment.fromJson(Map<String, dynamic> j)
      : equipmentId = j['equipmentId'] as String,
        name = j['name'] as String,
        areaId = j['areaId'] as String,
        areaName = j['areaName'] as String;
  final String equipmentId, name, areaId, areaName;
}

/// GET /api/v1/workers/me/areas item (equipment entries carry only equipmentId and name).
class WorkerArea {
  WorkerArea.fromJson(Map<String, dynamic> j)
      : areaId = j['areaId'] as String,
        name = j['name'] as String,
        equipment = (j['equipment'] as List)
            .map((e) => (equipmentId: (e as Map<String, dynamic>)['equipmentId'] as String, name: e['name'] as String))
            .toList();
  final String areaId, name;
  final List<({String equipmentId, String name})> equipment;
}

class ActiveAlerts {
  ActiveAlerts.fromJson(Map<String, dynamic> j)
      : storeId = j['storeId'] as String,
        openCritical = (j['openCritical'] as num).toInt(),
        openNonCritical = (j['openNonCritical'] as num).toInt(),
        hasCriticalLeakage = j['hasCriticalLeakage'] as bool,
        items = (j['items'] as List).map((e) => Alert.fromJson(e as Map<String, dynamic>)).toList(),
        latestSequence = (j['latestSequence'] as num).toInt();
  final String storeId;
  final int openCritical, openNonCritical, latestSequence;
  final bool hasCriticalLeakage;
  final List<Alert> items;
}

class ManualReportResult {
  ManualReportResult.fromJson(Map<String, dynamic> j)
      : alert = Alert.fromJson(j['alert'] as Map<String, dynamic>),
        attachedToExistingIncident = j['attachedToExistingIncident'] as bool,
        confirmation = j['confirmation'] as String;
  final Alert alert;
  final bool attachedToExistingIncident;
  final String confirmation;
}
