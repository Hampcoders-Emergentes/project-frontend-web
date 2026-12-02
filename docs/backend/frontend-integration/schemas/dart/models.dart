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

/// GET /stores/{storeId}/worker-invite (web) and GET /auth/workers/invite/{code} (preview, mobile).
class WorkerInvitePreview {
  WorkerInvitePreview.fromJson(Map<String, dynamic> j)
      : storeId = j['storeId'] as String,
        storeName = j['storeName'] as String,
        expiresAtUtc = DateTime.parse(j['expiresAtUtc'] as String);
  final String storeId, storeName;
  final DateTime expiresAtUtc;
}

/// POST /auth/workers/join 201. Same fields as [WorkerSession] plus [expiresIn] (seconds) and the profile.
class WorkerJoinSession extends WorkerSession {
  WorkerJoinSession.fromJson(Map<String, dynamic> j)
      : expiresIn = j['expiresIn'] as int,
        email = (j['worker'] as Map<String, dynamic>)['email'] as String,
        storeName = (j['worker'] as Map<String, dynamic>)['storeName'] as String,
        roleLabel = (j['worker'] as Map<String, dynamic>)['roleLabel'] as String?,
        super.fromJson(j);
  final int expiresIn;
  final String email, storeName;
  final String? roleLabel;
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
        anomalyType = j['anomalyType'] as String, // UPPER_SNAKE_CASE, see AnomalyTypes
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
            .toList(),
        reportId = j['reportId'] as String?,
        photos = ReportPhoto.listFrom(j['photos']);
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
  /// Report that opened a manual incident; null for telemetry alerts.
  final String? reportId;
  /// Photos of the opening report, oldest first.
  final List<ReportPhoto> photos;
}

class AttachedReport {
  AttachedReport.fromJson(Map<String, dynamic> j)
      : reportId = j['reportId'] as String?,
        category = j['category'] as String,
        description = j['description'] as String,
        reportedBy = j['reportedBy'] == null ? null : WorkerRef.fromJson(j['reportedBy'] as Map<String, dynamic>),
        reportedAtUtc = DateTime.parse(j['reportedAtUtc'] as String),
        photos = ReportPhoto.listFrom(j['photos']);
  /// Identifier of this report; photos are registered against it.
  final String? reportId;
  final String category, description;
  final WorkerRef? reportedBy;
  final DateTime reportedAtUtc;
  final List<ReportPhoto> photos;
}

/// Photo of an anomaly report. [url] is temporary: read the alert again when [urlExpiresAtUtc] is near.
class ReportPhoto {
  ReportPhoto.fromJson(Map<String, dynamic> j)
      : photoId = j['photoId'] as String,
        url = j['url'] as String?,
        urlExpiresAtUtc = j['urlExpiresAtUtc'] == null ? null : DateTime.parse(j['urlExpiresAtUtc'] as String),
        thumbnailUrl = j['thumbnailUrl'] as String?,
        format = j['format'] as String,
        sizeBytes = (j['sizeBytes'] as num).toInt(),
        width = (j['width'] as num?)?.toInt(),
        height = (j['height'] as num?)?.toInt(),
        uploadedAtUtc = DateTime.parse(j['uploadedAtUtc'] as String);
  static List<ReportPhoto> listFrom(Object? json) =>
      ((json as List?) ?? const []).map((p) => ReportPhoto.fromJson(p as Map<String, dynamic>)).toList();
  final String photoId, format;
  final String? url, thumbnailUrl;
  final DateTime? urlExpiresAtUtc;
  final int sizeBytes;
  final int? width, height;
  final DateTime uploadedAtUtc;
}

/// POST /api/v1/workers/me/anomaly-reports/{reportId}/photos/upload-url.
/// POST the file to [url] as multipart/form-data: a `file` part plus every entry of [fields], unchanged.
class ReportPhotoUpload {
  ReportPhotoUpload.fromJson(Map<String, dynamic> j)
      : url = j['url'] as String,
        fields = (j['fields'] as Map<String, dynamic>).map((k, v) => MapEntry(k, v as String)),
        publicId = j['publicId'] as String,
        maxBytes = (j['maxBytes'] as num).toInt(),
        maxPhotos = (j['maxPhotos'] as num).toInt(),
        remainingPhotos = (j['remainingPhotos'] as num).toInt(),
        expiresAtUtc = DateTime.parse(j['expiresAtUtc'] as String);
  final String url;
  final Map<String, String> fields;
  /// Register it with POST .../photos {"providerId": publicId} once the upload succeeded.
  final String publicId;
  final int maxBytes, maxPhotos, remainingPhotos;
  final DateTime expiresAtUtc;
}

/// GET /api/v1/workers/me/equipment item, with its live risk.
class WorkerEquipment {
  WorkerEquipment.fromJson(Map<String, dynamic> j)
      : equipmentId = j['equipmentId'] as String,
        name = j['name'] as String,
        areaId = j['areaId'] as String,
        areaName = j['areaName'] as String,
        riskLevel = j['riskLevel'] as String? ?? 'UNKNOWN',
        operationalState = j['operationalState'] as String? ?? 'UNKNOWN',
        isSupervised = j['isSupervised'] as bool? ?? false,
        doNotOperate = j['doNotOperate'] as bool? ?? false,
        recommendation = j['recommendation'] as String?;
  final String equipmentId, name, areaId, areaName;
  /// SAFE, WARNING, CRITICAL_RISK, DISCONNECTED or UNKNOWN.
  final String riskLevel;
  /// NORMAL, ANOMALY or UNKNOWN.
  final String operationalState;
  final bool isSupervised, doNotOperate;
  final String? recommendation;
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
        latestSequence = (j['latestSequence'] as num).toInt(),
        hasMore = j['hasMore'] as bool? ?? false,
        nextCursor = j['nextCursor'] as String?;
  final String storeId;
  final int openCritical, openNonCritical, latestSequence;
  /// Live for the whole store, on every page.
  final bool hasCriticalLeakage;
  final List<Alert> items;
  /// More pages of the same snapshot follow: request ?cursor=[nextCursor].
  final bool hasMore;
  final String? nextCursor;
}

class ManualReportResult {
  ManualReportResult.fromJson(Map<String, dynamic> j)
      : alert = Alert.fromJson(j['alert'] as Map<String, dynamic>),
        attachedToExistingIncident = j['attachedToExistingIncident'] as bool,
        confirmation = j['confirmation'] as String,
        reportId = j['reportId'] as String;
  final Alert alert;
  final bool attachedToExistingIncident;
  final String confirmation;
  /// This report (opening or attached); photos are registered against it.
  final String reportId;
}

/// The single envelope of every paginated list: { items, page, pageSize, totalItems, totalPages }.
/// Query ?page=1&pageSize=20; out-of-range values are clamped (page >= 1, 1 <= pageSize <= 100).
class PagedResult<T> {
  PagedResult.fromJson(Map<String, dynamic> j, T Function(Map<String, dynamic>) item)
      : items = (j['items'] as List).map((e) => item(e as Map<String, dynamic>)).toList(),
        page = (j['page'] as num).toInt(),
        pageSize = (j['pageSize'] as num).toInt(),
        totalItems = (j['totalItems'] as num).toInt(),
        totalPages = (j['totalPages'] as num).toInt();
  final List<T> items;
  final int page, pageSize, totalItems, totalPages;
  bool get hasNextPage => page < totalPages;
}

/// Anomaly codes shared by telemetry, grid status, alerts and SignalR events (MANUAL_REPORT: alerts only).
/// Kept as Strings in the models so a future code never breaks parsing.
abstract final class AnomalyTypes {
  static const currentLeakage = 'CURRENT_LEAKAGE', overcurrent = 'OVERCURRENT', voltageSag = 'VOLTAGE_SAG',
      voltageSwell = 'VOLTAGE_SWELL', highTemperature = 'HIGH_TEMPERATURE', moistureHazard = 'MOISTURE_HAZARD',
      connectionLost = 'CONNECTION_LOST', unusualConsumption = 'UNUSUAL_CONSUMPTION', shortCircuitRisk = 'SHORT_CIRCUIT_RISK',
      overconsumption = 'OVERCONSUMPTION', lowPowerFactor = 'LOW_POWER_FACTOR', abnormalFrequency = 'ABNORMAL_FREQUENCY',
      manualReport = 'MANUAL_REPORT';
}

/// GET /api/v1/workers/me/shift-handovers item (worker history, newest first).
class ShiftHandover {
  ShiftHandover.fromJson(Map<String, dynamic> j)
      : id = j['id'] as String,
        workerId = j['workerId'] as String,
        workerName = j['workerName'] as String,
        shiftDate = j['shiftDate'] as String,
        recordedAtUtc = DateTime.parse(j['recordedAtUtc'] as String),
        gridStatus = j['gridStatus'] as String,
        activeCriticalAlerts = (j['activeCriticalAlerts'] as num).toInt(),
        activeNonCriticalAlerts = (j['activeNonCriticalAlerts'] as num).toInt(),
        notes = j['notes'] as String?,
        managerNotified = j['managerNotified'] as bool;
  final String id, workerId, workerName, shiftDate, gridStatus;
  final DateTime recordedAtUtc;
  final int activeCriticalAlerts, activeNonCriticalAlerts;
  final String? notes;
  final bool managerNotified;
}

/// One sensor of GET /api/v1/workers/me/areas/{areaId}/environment.
class SensorEnvironment {
  SensorEnvironment.fromJson(Map<String, dynamic> j)
      : equipmentId = j['equipmentId'] as String,
        name = j['name'] as String,
        status = j['status'] as String,
        relativeHumidityPercent = (j['relativeHumidityPercent'] as num?)?.toDouble(),
        panelSurfaceMoistureDetected = j['panelSurfaceMoistureDetected'] as bool?,
        capturedAtUtc = j['capturedAtUtc'] == null ? null : DateTime.parse(j['capturedAtUtc'] as String),
        reason = j['reason'] as String;
  final String equipmentId, name, reason;
  /// HAZARD, WARNING, NORMAL or UNMONITORED.
  final String status;
  final double? relativeHumidityPercent;
  final bool? panelSurfaceMoistureDetected;
  final DateTime? capturedAtUtc;
}

/// GET /api/v1/workers/me/areas/{areaId}/environment: humidity and wet surfaces near the panels of an area.
class AreaEnvironment {
  AreaEnvironment.fromJson(Map<String, dynamic> j)
      : areaId = j['areaId'] as String,
        areaName = j['areaName'] as String,
        status = j['status'] as String,
        isMonitored = j['isMonitored'] as bool,
        avoidElectricalContact = j['avoidElectricalContact'] as bool,
        maxRelativeHumidityPercent = (j['maxRelativeHumidityPercent'] as num?)?.toDouble(),
        surfaceMoistureDetected = j['surfaceMoistureDetected'] as bool,
        recommendation = j['recommendation'] as String,
        warningHumidityPercent = (j['warningHumidityPercent'] as num).toDouble(),
        severeHumidityPercent = (j['severeHumidityPercent'] as num).toDouble(),
        sensors = (j['sensors'] as List).map((e) => SensorEnvironment.fromJson(e as Map<String, dynamic>)).toList(),
        evaluatedAtUtc = DateTime.parse(j['evaluatedAtUtc'] as String);
  final String areaId, areaName, recommendation;
  /// HAZARD (wet surface warning), WARNING (high humidity), NORMAL, or UNMONITORED (advise caution).
  final String status;
  final bool isMonitored, avoidElectricalContact, surfaceMoistureDetected;
  final double? maxRelativeHumidityPercent;
  final double warningHumidityPercent, severeHumidityPercent;
  final List<SensorEnvironment> sensors;
  final DateTime evaluatedAtUtc;
}
