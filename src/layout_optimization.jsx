/*
 * Circular Infographic Generator
 * Item Label Layout Optimization
 *
 * Detects item-label overlaps with other labels and item icons, then moves
 * automatic item groups radially. Input layout coordinates and distances
 * are in millimeters;
 * Illustrator bounds and PageItem.translate offsets are in points; angles
 * are in degrees. Coordinates use the existing artboard convention.
 *
 * optimizeItemLabelCollisions(layoutCategories, itemsGroup, options)
 * options: {
 *     centerXmm: number,
 *     centerYmm: number,
 *     collisionPaddingMm: optional nonnegative number (default 0),
 *     adjustmentStepMm: optional positive number (default 1),
 *     maxRadialAdjustmentMm: optional nonnegative number (default 10),
 *     maxIterations: optional nonnegative integer (default 100, hard cap 10)
 * }
 * Label-to-icon moves use a fixed 5 mm step and a 20 mm radial limit.
 *
 * The returned report contains an adjusted layout, initial collisions,
 * applied adjustments, and final unresolved collisions. This module does not
 * display dialogs.
 */

function optimizeItemLabelCollisions(layoutCategories, itemsGroup, options) {
    function directionalStepMm(record, direction, maxAdjustmentMm,
        stepMm) {
        var remainingLimit = (direction > 0) ?
            maxAdjustmentMm - record.radialAdjustmentMm :
            maxAdjustmentMm + record.radialAdjustmentMm;
        var amount = Math.min(stepMm, remainingLimit);
        if (direction < 0) {
            amount = Math.min(amount,
                record.radialDistanceMm - 0.000001);
        }
        if (amount <= 0) {
            return 0;
        }
        return direction * amount;
    }

    function requireFiniteOptimizerNumber(value, description) {
        if (typeof value !== "number" || !isFinite(value)) {
            throw new Error(description + " must be a finite number.");
        }
    }

    function findOptimizerGroup(collection, expectedName) {
        var collectionIndex;
        for (collectionIndex = 0; collectionIndex < collection.length;
            collectionIndex++) {
            if (collection[collectionIndex].name === expectedName) {
                return collection[collectionIndex];
            }
        }
        return null;
    }

    function copyOptimizerLayout(sourceCategories, records) {
        var copy = [];
        var categoryIndex;
        var itemIndex;
        var recordIndex = 0;
        for (categoryIndex = 0; categoryIndex < sourceCategories.length;
            categoryIndex++) {
            var sourceCategory = sourceCategories[categoryIndex];
            var categoryCopy = {
                categoryIndex: sourceCategory.categoryIndex,
                name: sourceCategory.name,
                startAngle: sourceCategory.startAngle,
                endAngle: sourceCategory.endAngle,
                items: []
            };
            for (itemIndex = 0; itemIndex < sourceCategory.items.length;
                itemIndex++) {
                var sourceItem = sourceCategory.items[itemIndex];
                var record = records[recordIndex];
                categoryCopy.items.push({
                    categoryIndex: sourceItem.categoryIndex,
                    itemIndex: sourceItem.itemIndex,
                    name: sourceItem.name,
                    angle: sourceItem.angle,
                    xMm: record.xMm,
                    yMm: record.yMm,
                    radialDistanceMm: record.radialDistanceMm,
                    side: sourceItem.side,
                    isManual: sourceItem.isManual
                });
                recordIndex++;
            }
            copy.push(categoryCopy);
        }
        return copy;
    }

    function readOptimizerBounds(textFrame, paddingPt) {
        var bounds = textFrame.geometricBounds;
        if (!bounds || bounds.length !== 4) {
            throw new Error("An item label returned invalid geometric bounds.");
        }
        var boundIndex;
        for (boundIndex = 0; boundIndex < 4; boundIndex++) {
            if (typeof bounds[boundIndex] !== "number" ||
                !isFinite(bounds[boundIndex])) {
                throw new Error("An item label returned non-finite bounds.");
            }
        }
        var halfPadding = paddingPt / 2;
        return {
            left: Math.min(bounds[0], bounds[2]) - halfPadding,
            top: Math.max(bounds[1], bounds[3]) + halfPadding,
            right: Math.max(bounds[0], bounds[2]) + halfPadding,
            bottom: Math.min(bounds[1], bounds[3]) - halfPadding
        };
    }

    function translateOptimizerBounds(bounds, deltaXPt, deltaYPt) {
        return {
            left: bounds.left + deltaXPt,
            top: bounds.top + deltaYPt,
            right: bounds.right + deltaXPt,
            bottom: bounds.bottom + deltaYPt
        };
    }

    function optimizerRadialTranslation(record, deltaMm, mmToPoints) {
        var radians = record.angle * Math.PI / 180;
        return {
            xPt: deltaMm * mmToPoints * Math.cos(radians),
            yPt: -deltaMm * mmToPoints * Math.sin(radians)
        };
    }

    function translateOptimizerRecord(record, deltaMm, mmToPoints) {
        if (deltaMm === 0) {
            return { xPt: 0, yPt: 0, applied: false };
        }
        var translation = optimizerRadialTranslation(record, deltaMm,
            mmToPoints);
        record.itemGroup.translate(translation.xPt, translation.yPt);
        translation.applied = true;
        return translation;
    }

    function refreshOptimizerBounds(records, paddingPt) {
        var recordIndex;
        for (recordIndex = 0; recordIndex < records.length; recordIndex++) {
            records[recordIndex].bounds = readOptimizerBounds(
                records[recordIndex].textFrame, paddingPt);
            records[recordIndex].iconBounds = readOptimizerBounds(
                records[recordIndex].iconPath, paddingPt);
        }
    }

    function measureLiveOptimizerCollisions(records, paddingPt) {
        refreshOptimizerBounds(records, paddingPt);
        return measureOptimizerCollisions(records, -1, null, null);
    }

    function evaluatePairedOptimizerTrial(records, firstIndex, firstDeltaMm,
        secondIndex, secondDeltaMm, mmToPoints, paddingPt) {
        var firstTranslation = null;
        var secondTranslation = null;
        var trialMeasure;
        try {
            firstTranslation = translateOptimizerRecord(
                records[firstIndex], firstDeltaMm, mmToPoints);
            if (secondIndex >= 0) {
                secondTranslation = translateOptimizerRecord(
                    records[secondIndex], secondDeltaMm, mmToPoints);
            }
            trialMeasure = measureLiveOptimizerCollisions(records, paddingPt);
        } finally {
            if (secondIndex >= 0 && secondTranslation &&
                secondTranslation.applied) {
                records[secondIndex].itemGroup.translate(
                    -secondTranslation.xPt, -secondTranslation.yPt);
            }
            if (firstTranslation && firstTranslation.applied) {
                records[firstIndex].itemGroup.translate(
                    -firstTranslation.xPt, -firstTranslation.yPt);
            }
            refreshOptimizerBounds(records, paddingPt);
        }
        return trialMeasure;
    }

    function addOptimizerPairCandidate(pairCandidates, seenPairKeys,
        firstIndex, secondIndex, maximumPairCandidates) {
        if (firstIndex === secondIndex) {
            return;
        }
        if (secondIndex >= 0 && firstIndex < secondIndex) {
            var swapIndex = firstIndex;
            firstIndex = secondIndex;
            secondIndex = swapIndex;
        }
        var pairKey = String(firstIndex) + ":" + String(secondIndex);
        var pairIndex;
        for (pairIndex = 0; pairIndex < seenPairKeys.length; pairIndex++) {
            if (seenPairKeys[pairIndex] === pairKey) {
                return;
            }
        }
        if (pairCandidates.length >= maximumPairCandidates) {
            return;
        }
        seenPairKeys.push(pairKey);
        pairCandidates.push({
            firstIndex: firstIndex,
            secondIndex: secondIndex
        });
    }

    function getRelevantOptimizerPairs(measure, records,
        maximumPairCandidates) {
        var pairCandidates = [];
        var seenPairKeys = [];
        var participants = [];
        var collisionIndex;
        var participantIndex;
        for (collisionIndex = 0;
            collisionIndex < measure.collisions.length; collisionIndex++) {
            var collision = measure.collisions[collisionIndex];
            var firstIndex = collision.firstRecordIndex;
            var secondIndex = collision.secondRecordIndex;
            if (!records[firstIndex].isManual) {
                participants.push(firstIndex);
            }
            if (!records[secondIndex].isManual) {
                participants.push(secondIndex);
            }
            if (!records[firstIndex].isManual &&
                !records[secondIndex].isManual) {
                addOptimizerPairCandidate(pairCandidates, seenPairKeys,
                    firstIndex, secondIndex, maximumPairCandidates);
            }
        }

        // Pair only items involved in current conflicts; unrelated infographic
        // items are never added to the combinatorial search.
        var uniqueParticipants = [];
        for (participantIndex = 0; participantIndex < participants.length;
            participantIndex++) {
            var participant = participants[participantIndex];
            var participantSeen = false;
            var uniqueIndex;
            for (uniqueIndex = 0; uniqueIndex < uniqueParticipants.length;
                uniqueIndex++) {
                if (uniqueParticipants[uniqueIndex] === participant) {
                    participantSeen = true;
                    break;
                }
            }
            if (!participantSeen) {
                uniqueParticipants.push(participant);
            }
        }
        for (participantIndex = 0;
            participantIndex < uniqueParticipants.length; participantIndex++) {
            addOptimizerPairCandidate(pairCandidates, seenPairKeys,
                uniqueParticipants[participantIndex], -1,
                maximumPairCandidates);
        }
        for (participantIndex = 0;
            participantIndex < uniqueParticipants.length; participantIndex++) {
            var otherIndex;
            for (otherIndex = participantIndex + 1;
                otherIndex < uniqueParticipants.length; otherIndex++) {
                addOptimizerPairCandidate(pairCandidates, seenPairKeys,
                    uniqueParticipants[participantIndex],
                    uniqueParticipants[otherIndex], maximumPairCandidates);
            }
        }
        return pairCandidates;
    }

    function optimizerPairDeltaIsValid(record, deltaMm) {
        return Math.abs(record.radialAdjustmentMm + deltaMm) <=
                20.000001 &&
            record.radialDistanceMm + deltaMm > 0.000001;
    }

    function measureOptimizerCollisions(records, overrideIndex,
        overrideLabelBounds, overrideIconBounds) {
        var collisions = [];
        var overlapAreaPt2 = 0;
        var firstIndex;
        var secondIndex;

        // Preserve the existing label-to-label ordering and measurement.
        for (firstIndex = 0; firstIndex < records.length; firstIndex++) {
            var firstBounds = (firstIndex === overrideIndex) ?
                overrideLabelBounds : records[firstIndex].bounds;
            for (secondIndex = firstIndex + 1;
                secondIndex < records.length; secondIndex++) {
                var secondBounds = (secondIndex === overrideIndex) ?
                    overrideLabelBounds : records[secondIndex].bounds;
                var overlapWidth = Math.min(firstBounds.right,
                    secondBounds.right) - Math.max(firstBounds.left,
                    secondBounds.left);
                var overlapHeight = Math.min(firstBounds.top,
                    secondBounds.top) - Math.max(firstBounds.bottom,
                    secondBounds.bottom);
                if (overlapWidth > 0 && overlapHeight > 0) {
                    var area = overlapWidth * overlapHeight;
                    collisions.push({
                        collisionType: "label-label",
                        firstRecordIndex: firstIndex,
                        secondRecordIndex: secondIndex,
                        overlapAreaPt2: area
                    });
                    overlapAreaPt2 += area;
                }
            }
        }

        // A label may overlap another item's icon, but its own icon is
        // intentionally excluded. Icons are tested as bounds only; icon-icon
        // and category-label collisions are outside this optimizer's scope.
        for (firstIndex = 0; firstIndex < records.length; firstIndex++) {
            firstBounds = (firstIndex === overrideIndex) ?
                overrideLabelBounds : records[firstIndex].bounds;
            for (secondIndex = 0; secondIndex < records.length;
                secondIndex++) {
                if (firstIndex === secondIndex) {
                    continue;
                }
                var secondIconBounds = (secondIndex === overrideIndex) ?
                    overrideIconBounds : records[secondIndex].iconBounds;
                overlapWidth = Math.min(firstBounds.right,
                    secondIconBounds.right) - Math.max(firstBounds.left,
                    secondIconBounds.left);
                overlapHeight = Math.min(firstBounds.top,
                    secondIconBounds.top) - Math.max(firstBounds.bottom,
                    secondIconBounds.bottom);
                if (overlapWidth > 0 && overlapHeight > 0) {
                    area = overlapWidth * overlapHeight;
                    collisions.push({
                        collisionType: "label-icon",
                        firstRecordIndex: firstIndex,
                        secondRecordIndex: secondIndex,
                        overlapAreaPt2: area
                    });
                    overlapAreaPt2 += area;
                }
            }
        }
        return {
            collisions: collisions,
            overlapAreaPt2: overlapAreaPt2
        };
    }

    function scoreIsBetter(candidate, current) {
        return compareGlobalScores(candidate, current) < 0;
    }

    function compareGlobalScores(first, second) {
        if (first.collisions.length < second.collisions.length) {
            return -1;
        }
        if (first.collisions.length > second.collisions.length) {
            return 1;
        }
        if (first.overlapAreaPt2 < second.overlapAreaPt2 - 0.000001) {
            return -1;
        }
        if (first.overlapAreaPt2 > second.overlapAreaPt2 + 0.000001) {
            return 1;
        }
        return 0;
    }

    function addSingleMoveCandidate(candidates, recordIndex,
        collision, collisionType) {
        var record = itemRecords[recordIndex];
        if (record.isManual) {
            return;
        }
        var labelOwnerPriority = (collisionType === "label-label" ||
            recordIndex === collision.firstRecordIndex) ? 0 : 1;
        var candidateIndex;
        for (candidateIndex = 0; candidateIndex < candidates.length;
            candidateIndex++) {
            if (candidates[candidateIndex].recordIndex === recordIndex) {
                if (labelOwnerPriority <
                    candidates[candidateIndex].labelOwnerPriority) {
                    candidates[candidateIndex].labelOwnerPriority =
                        labelOwnerPriority;
                    candidates[candidateIndex].triggerCollisionType =
                        collisionType;
                } else if (labelOwnerPriority ===
                    candidates[candidateIndex].labelOwnerPriority &&
                    collisionType === "label-label") {
                    candidates[candidateIndex].triggerCollisionType =
                        collisionType;
                }
                return;
            }
        }
        candidates.push({
            recordIndex: recordIndex,
            labelOwnerPriority: labelOwnerPriority,
            triggerCollisionType: collisionType
        });
    }

    function singleMoveWinsTie(candidate, current) {
        if (candidate.labelOwnerPriority !== current.labelOwnerPriority) {
            return candidate.labelOwnerPriority < current.labelOwnerPriority;
        }
        var candidateOutward = candidate.radialDeltaMm > 0;
        var currentOutward = current.radialDeltaMm > 0;
        if (candidateOutward !== currentOutward) {
            return candidateOutward;
        }
        return candidate.recordIndex < current.recordIndex;
    }

    function markLabelIconParticipants(measure, records) {
        var collisionIndex;
        for (collisionIndex = 0;
            collisionIndex < measure.collisions.length; collisionIndex++) {
            var collision = measure.collisions[collisionIndex];
            if (collision.collisionType === "label-icon") {
                records[collision.firstRecordIndex].hasLabelIconCollision = true;
                records[collision.secondRecordIndex].hasLabelIconCollision = true;
            }
        }
    }

    function makeCollisionReport(collision, records, reason) {
        var first = records[collision.firstRecordIndex];
        var second = records[collision.secondRecordIndex];
        var pointsToMm = 25.4 / 72;
        return {
            collisionType: collision.collisionType,
            firstItem: {
                categoryIndex: first.categoryIndex,
                itemIndex: first.itemIndex,
                name: first.name
            },
            secondItem: {
                categoryIndex: second.categoryIndex,
                itemIndex: second.itemIndex,
                name: second.name
            },
            overlapAreaMm2: collision.overlapAreaPt2 *
                pointsToMm * pointsToMm,
            reason: reason || "detected"
        };
    }

    function hasRadialRoom(record, direction, maxAdjustmentMm,
        stepMm) {
        return directionalStepMm(record, direction, maxAdjustmentMm,
            stepMm) !== 0;
    }

    function directionOffsetMm(record, direction, maxAdjustmentMm,
        stepMm) {
        return directionalStepMm(record, direction, maxAdjustmentMm,
            stepMm);
    }

    function collisionReason(collision, records, maxAdjustmentMm,
        stepMm, iterationLimitReached) {
        var first = records[collision.firstRecordIndex];
        var second = records[collision.secondRecordIndex];
        if (collision.collisionType === "label-icon") {
            maxAdjustmentMm = 20;
            stepMm = 5;
        }
        if (first.isManual && second.isManual) {
            return "both-items-manual";
        }
        if (iterationLimitReached) {
            return "iteration-limit";
        }
        var firstRoom = !first.isManual &&
            (hasRadialRoom(first, 1, maxAdjustmentMm, stepMm) ||
                hasRadialRoom(first, -1, maxAdjustmentMm, stepMm));
        var secondRoom = !second.isManual &&
            (hasRadialRoom(second, 1, maxAdjustmentMm, stepMm) ||
                hasRadialRoom(second, -1, maxAdjustmentMm, stepMm));
        if (!firstRoom && !secondRoom) {
            return "adjustment-limit";
        }
        return "no-improving-radial-step";
    }

    var settings = options || {};
    if (!(layoutCategories instanceof Array) || layoutCategories.length === 0) {
        throw new Error("At least one item layout category is required.");
    }
    if (!itemsGroup || itemsGroup.typename !== "GroupItem") {
        throw new Error("The Items Group returned by drawItemLayouts is required.");
    }
    requireFiniteOptimizerNumber(settings.centerXmm,
        "Optimizer center X in millimeters");
    requireFiniteOptimizerNumber(settings.centerYmm,
        "Optimizer center Y in millimeters");

    var collisionPaddingMm =
        (typeof settings.collisionPaddingMm === "undefined") ?
            0 : settings.collisionPaddingMm;
    var adjustmentStepMm =
        (typeof settings.adjustmentStepMm === "undefined") ?
            1 : settings.adjustmentStepMm;
    var maxRadialAdjustmentMm =
        (typeof settings.maxRadialAdjustmentMm === "undefined") ?
            10 : settings.maxRadialAdjustmentMm;
    var maxIterations = (typeof settings.maxIterations === "undefined") ?
        100 : settings.maxIterations;
    // Test-only seed is ignored unless explicitly provided by the test file.
    var testInitialRadialAdjustmentMm =
        (typeof settings._testInitialRadialAdjustmentMm === "undefined") ?
            0 : settings._testInitialRadialAdjustmentMm;
    var acceptedAdjustmentLimit;

    requireFiniteOptimizerNumber(collisionPaddingMm,
        "Collision padding in millimeters");
    requireFiniteOptimizerNumber(adjustmentStepMm,
        "Adjustment step in millimeters");
    requireFiniteOptimizerNumber(maxRadialAdjustmentMm,
        "Maximum radial adjustment in millimeters");
    requireFiniteOptimizerNumber(maxIterations, "Iteration limit");
    requireFiniteOptimizerNumber(testInitialRadialAdjustmentMm,
        "Test initial radial adjustment");
    if (collisionPaddingMm < 0 || adjustmentStepMm <= 0 ||
        maxRadialAdjustmentMm < 0 || maxIterations < 0 ||
        Math.floor(maxIterations) !== maxIterations ||
        Math.abs(testInitialRadialAdjustmentMm) >
            maxRadialAdjustmentMm + 0.000001) {
        throw new Error("Invalid collision optimization settings.");
    }
    acceptedAdjustmentLimit = Math.min(maxIterations, 10);

    var itemRecords = [];
    var seenCategoryGroupNames = [];
    var categoryIndex;
    var itemIndex;
    var itemCount = 0;
    for (categoryIndex = 0; categoryIndex < layoutCategories.length;
        categoryIndex++) {
        var category = layoutCategories[categoryIndex];
        if (!category || category.categoryIndex === undefined ||
            category.categoryIndex === null || typeof category.name !== "string" ||
            !(category.items instanceof Array) || category.items.length === 0) {
            throw new Error("Invalid optimizer category at position " +
                categoryIndex + ".");
        }
        var expectedCategoryName = "Category " +
            String(category.categoryIndex) + " - " + category.name;
        var identityIndex;
        for (identityIndex = 0; identityIndex < seenCategoryGroupNames.length;
            identityIndex++) {
            if (seenCategoryGroupNames[identityIndex] ===
                expectedCategoryName) {
                throw new Error("Category group identities must be unique.");
            }
        }
        seenCategoryGroupNames.push(expectedCategoryName);
        var categoryGroup = findOptimizerGroup(itemsGroup.groupItems,
            expectedCategoryName);
        if (!categoryGroup || categoryGroup.typename !== "GroupItem") {
            throw new Error("Could not find item category group: " +
                expectedCategoryName);
        }

        var seenItemGroupNames = [];
        for (itemIndex = 0; itemIndex < category.items.length; itemIndex++) {
            var item = category.items[itemIndex];
            if (!item || item.itemIndex === undefined ||
                item.itemIndex === null || typeof item.name !== "string" ||
                item.categoryIndex !== category.categoryIndex ||
                typeof item.isManual !== "boolean") {
                throw new Error("Invalid optimizer item at category " +
                    category.name + ", position " + itemIndex + ".");
            }
            requireFiniteOptimizerNumber(item.angle, "Item angle");
            requireFiniteOptimizerNumber(item.xMm, "Item X coordinate");
            requireFiniteOptimizerNumber(item.yMm, "Item Y coordinate");
            requireFiniteOptimizerNumber(item.radialDistanceMm,
                "Item radial distance");
            if (item.radialDistanceMm <= 0) {
                throw new Error("Item radial distance must be positive.");
            }

            var expectedItemName = "Item " + String(item.itemIndex) +
                " - " + item.name;
            for (identityIndex = 0; identityIndex < seenItemGroupNames.length;
                identityIndex++) {
                if (seenItemGroupNames[identityIndex] === expectedItemName) {
                    throw new Error("Item group identities must be unique " +
                        "within category " + category.name + ".");
                }
            }
            seenItemGroupNames.push(expectedItemName);
            var itemGroup = findOptimizerGroup(categoryGroup.groupItems,
                expectedItemName);
            if (!itemGroup || itemGroup.typename !== "GroupItem" ||
                itemGroup.textFrames.length !== 1 ||
                itemGroup.pathItems.length !== 1) {
                throw new Error("Could not find the item group and its single " +
                    "text label and icon: " + expectedItemName);
            }
            if (itemGroup.pathItems[0].typename !== "PathItem") {
                throw new Error("The item icon is not a native path: " +
                    expectedItemName);
            }
            itemRecords.push({
                categoryIndex: item.categoryIndex,
                categoryName: category.name,
                itemIndex: item.itemIndex,
                name: item.name,
                angle: item.angle,
                xMm: item.xMm,
                yMm: item.yMm,
                radialDistanceMm: item.radialDistanceMm,
                radialAdjustmentMm: item.isManual ? 0 :
                    testInitialRadialAdjustmentMm,
                isManual: item.isManual,
                itemGroup: itemGroup,
                textFrame: itemGroup.textFrames[0],
                iconPath: itemGroup.pathItems[0]
            });
            itemCount++;
        }
    }
    if (itemCount === 0) {
        throw new Error("At least one item label is required.");
    }

    if (app.documents.length === 0) {
        throw new Error("Open an Illustrator document before optimizing labels.");
    }

    var previousCoordinateSystem = app.coordinateSystem;
    var report;
    try {
        app.coordinateSystem = CoordinateSystem.ARTBOARDCOORDINATESYSTEM;
        var mmToPoints = 72 / 25.4;
        var paddingPt = collisionPaddingMm * mmToPoints;
        var labelIconAdjustmentStepMm = 5;
        var labelIconMaxRadialAdjustmentMm = 20;
        var recordIndex;
        for (recordIndex = 0; recordIndex < itemRecords.length;
            recordIndex++) {
            itemRecords[recordIndex].bounds = readOptimizerBounds(
                itemRecords[recordIndex].textFrame, paddingPt);
            itemRecords[recordIndex].iconBounds = readOptimizerBounds(
                itemRecords[recordIndex].iconPath, paddingPt);
        }

        var initialMeasure = measureOptimizerCollisions(itemRecords, -1,
            null, null);
        markLabelIconParticipants(initialMeasure, itemRecords);
        var initialCollisions = [];
        var collisionIndex;
        for (collisionIndex = 0;
            collisionIndex < initialMeasure.collisions.length;
            collisionIndex++) {
            initialCollisions.push(makeCollisionReport(
                initialMeasure.collisions[collisionIndex], itemRecords));
        }

        var adjustments = [];
        var iterationCount = 0;
        var pairedSearchInvocationCount = 0;
        var pairedSearchTrialCount = 0;
        var pairedAdjustmentCount = 0;
        var stoppedForIterationLimit = false;
        var currentMeasure = initialMeasure;

        while (currentMeasure.collisions.length > 0 &&
            iterationCount < acceptedAdjustmentLimit) {
            var chosenMove = null;
            var singleMoveCandidates = [];
            var collisionScanIndex;

            // Gather every automatic item involved in a current collision.
            // Candidate evaluation below scores each move against all current
            // collisions, not just the collision that introduced the item.
            for (collisionScanIndex = 0;
                collisionScanIndex < currentMeasure.collisions.length;
                collisionScanIndex++) {
                var collision = currentMeasure.collisions[collisionScanIndex];
                var firstRecordIndex = collision.firstRecordIndex;
                var secondRecordIndex = collision.secondRecordIndex;
                addSingleMoveCandidate(singleMoveCandidates,
                    firstRecordIndex, collision, collision.collisionType);
                addSingleMoveCandidate(singleMoveCandidates,
                    secondRecordIndex, collision, collision.collisionType);
            }

            var candidateRecordPosition;
            for (candidateRecordPosition = 0;
                candidateRecordPosition < singleMoveCandidates.length;
                candidateRecordPosition++) {
                var moveCandidate =
                    singleMoveCandidates[candidateRecordPosition];
                var moveRecord = itemRecords[moveCandidate.recordIndex];
                var usesLabelIconLimits = moveRecord.hasLabelIconCollision;
                var candidateStepMm = usesLabelIconLimits ?
                    labelIconAdjustmentStepMm : adjustmentStepMm;
                var candidateLimitMm = usesLabelIconLimits ?
                    labelIconMaxRadialAdjustmentMm : maxRadialAdjustmentMm;
                var directionIndex;
                for (directionIndex = 0; directionIndex < 2;
                    directionIndex++) {
                    var direction = (directionIndex === 0) ? 1 : -1;
                    if (!hasRadialRoom(moveRecord, direction,
                        candidateLimitMm, candidateStepMm)) {
                        continue;
                    }
                    var radialDeltaMm = directionOffsetMm(moveRecord,
                        direction, candidateLimitMm, candidateStepMm);
                    var radians = moveRecord.angle * Math.PI / 180;
                    var deltaXPt = radialDeltaMm * mmToPoints *
                        Math.cos(radians);
                    var deltaYPt = -radialDeltaMm * mmToPoints *
                        Math.sin(radians);
                    var candidateBounds = translateOptimizerBounds(
                        moveRecord.bounds, deltaXPt, deltaYPt);
                    var candidateIconBounds = translateOptimizerBounds(
                        moveRecord.iconBounds, deltaXPt, deltaYPt);
                    var candidateMeasure = measureOptimizerCollisions(
                        itemRecords, moveCandidate.recordIndex,
                        candidateBounds, candidateIconBounds);
                    var candidateMove = {
                        recordIndex: moveCandidate.recordIndex,
                        labelOwnerPriority:
                            moveCandidate.labelOwnerPriority,
                        radialDeltaMm: radialDeltaMm,
                        deltaXPt: deltaXPt,
                        deltaYPt: deltaYPt,
                        triggerCollisionType:
                            moveCandidate.triggerCollisionType,
                        measure: candidateMeasure
                    };
                    if (scoreIsBetter(candidateMeasure, currentMeasure) &&
                        (chosenMove === null ||
                            scoreIsBetter(candidateMeasure,
                                chosenMove.measure) ||
                            (compareGlobalScores(candidateMeasure,
                                chosenMove.measure) === 0 &&
                                singleMoveWinsTie(candidateMove, chosenMove)))) {
                        chosenMove = candidateMove;
                    }
                }
            }

            if (chosenMove === null) {
                pairedSearchInvocationCount++;
                var maximumPairCandidates = 30;
                var relevantPairs = getRelevantOptimizerPairs(currentMeasure,
                    itemRecords, maximumPairCandidates);
                var pairDeltas = [5, 10, 15, 20, 0, -5, -10, -15, -20];
                var maximumPairedTrials = 2500;
                var chosenPairMove = null;
                var pairCandidateIndex;

                for (pairCandidateIndex = 0;
                    pairCandidateIndex < relevantPairs.length;
                    pairCandidateIndex++) {
                    var relevantPair = relevantPairs[pairCandidateIndex];
                    var firstPairRecord =
                        itemRecords[relevantPair.firstIndex];
                    var secondPairRecord = (relevantPair.secondIndex >= 0) ?
                        itemRecords[relevantPair.secondIndex] : null;
                    var firstDeltaIndex;
                    for (firstDeltaIndex = 0;
                        firstDeltaIndex < pairDeltas.length;
                        firstDeltaIndex++) {
                        var firstDeltaMm = pairDeltas[firstDeltaIndex];
                        if (!optimizerPairDeltaIsValid(firstPairRecord,
                            firstDeltaMm)) {
                            continue;
                        }
                        var secondDeltaStart = (secondPairRecord === null) ?
                            4 : 0;
                        var secondDeltaEnd = (secondPairRecord === null) ?
                            4 : pairDeltas.length - 1;
                        var secondDeltaIndex;
                        for (secondDeltaIndex = secondDeltaStart;
                            secondDeltaIndex <= secondDeltaEnd;
                            secondDeltaIndex++) {
                            var secondDeltaMm = (secondPairRecord === null) ?
                                0 : pairDeltas[secondDeltaIndex];
                            if (firstDeltaMm === 0 && secondDeltaMm === 0) {
                                continue;
                            }
                            if (secondPairRecord !== null &&
                                !optimizerPairDeltaIsValid(secondPairRecord,
                                    secondDeltaMm)) {
                                continue;
                            }
                            if (pairedSearchTrialCount >= maximumPairedTrials) {
                                break;
                            }
                            var pairMeasure = evaluatePairedOptimizerTrial(
                                itemRecords, relevantPair.firstIndex,
                                firstDeltaMm, relevantPair.secondIndex,
                                secondDeltaMm, mmToPoints, paddingPt);
                            pairedSearchTrialCount++;
                            if (scoreIsBetter(pairMeasure, currentMeasure) &&
                                (chosenPairMove === null ||
                                    scoreIsBetter(pairMeasure,
                                        chosenPairMove.measure))) {
                                chosenPairMove = {
                                    firstIndex: relevantPair.firstIndex,
                                    firstDeltaMm: firstDeltaMm,
                                    secondIndex: relevantPair.secondIndex,
                                    secondDeltaMm: secondDeltaMm,
                                    measure: pairMeasure
                                };
                            }
                        }
                        if (pairedSearchTrialCount >= maximumPairedTrials) {
                            break;
                        }
                    }
                    if (pairedSearchTrialCount >= maximumPairedTrials) {
                        break;
                    }
                }

                if (chosenPairMove === null) {
                    break;
                }

                var pairedMeasureBefore = currentMeasure;
                var pairedMoveItems = [];
                var pairedFirstRecord =
                    itemRecords[chosenPairMove.firstIndex];
                var pairedFirstOldRadius =
                    pairedFirstRecord.radialDistanceMm;
                var pairedFirstTranslation = translateOptimizerRecord(
                    pairedFirstRecord, chosenPairMove.firstDeltaMm,
                    mmToPoints);
                var pairedSecondRecord = null;
                var pairedSecondOldRadius = 0;
                var pairedSecondTranslation = null;
                if (chosenPairMove.secondIndex >= 0 &&
                    chosenPairMove.secondDeltaMm !== 0) {
                    pairedSecondRecord =
                        itemRecords[chosenPairMove.secondIndex];
                    pairedSecondOldRadius =
                        pairedSecondRecord.radialDistanceMm;
                    try {
                        pairedSecondTranslation = translateOptimizerRecord(
                            pairedSecondRecord, chosenPairMove.secondDeltaMm,
                            mmToPoints);
                    } catch (pairedApplyError) {
                        if (pairedFirstTranslation.applied) {
                            pairedFirstRecord.itemGroup.translate(
                                -pairedFirstTranslation.xPt,
                                -pairedFirstTranslation.yPt);
                        }
                        refreshOptimizerBounds(itemRecords, paddingPt);
                        throw pairedApplyError;
                    }
                }
                pairedFirstRecord.radialDistanceMm +=
                    chosenPairMove.firstDeltaMm;
                pairedFirstRecord.radialAdjustmentMm +=
                    chosenPairMove.firstDeltaMm;
                var pairedFirstRadians = pairedFirstRecord.angle * Math.PI / 180;
                pairedFirstRecord.xMm = settings.centerXmm +
                    pairedFirstRecord.radialDistanceMm *
                    Math.cos(pairedFirstRadians);
                pairedFirstRecord.yMm = settings.centerYmm -
                    pairedFirstRecord.radialDistanceMm *
                    Math.sin(pairedFirstRadians);
                if (chosenPairMove.firstDeltaMm !== 0) {
                    pairedMoveItems.push({
                        categoryIndex: pairedFirstRecord.categoryIndex,
                        categoryName: pairedFirstRecord.categoryName,
                        itemIndex: pairedFirstRecord.itemIndex,
                        itemName: pairedFirstRecord.name,
                        angle: pairedFirstRecord.angle,
                        fromRadialDistanceMm: pairedFirstOldRadius,
                        toRadialDistanceMm:
                            pairedFirstRecord.radialDistanceMm,
                        radialDeltaMm: chosenPairMove.firstDeltaMm,
                        xMm: pairedFirstRecord.xMm,
                        yMm: pairedFirstRecord.yMm
                    });
                }

                if (pairedSecondRecord !== null) {
                    pairedSecondRecord.radialDistanceMm +=
                        chosenPairMove.secondDeltaMm;
                    pairedSecondRecord.radialAdjustmentMm +=
                        chosenPairMove.secondDeltaMm;
                    var pairedSecondRadians =
                        pairedSecondRecord.angle * Math.PI / 180;
                    pairedSecondRecord.xMm = settings.centerXmm +
                        pairedSecondRecord.radialDistanceMm *
                        Math.cos(pairedSecondRadians);
                    pairedSecondRecord.yMm = settings.centerYmm -
                        pairedSecondRecord.radialDistanceMm *
                        Math.sin(pairedSecondRadians);
                    pairedMoveItems.push({
                        categoryIndex: pairedSecondRecord.categoryIndex,
                        categoryName: pairedSecondRecord.categoryName,
                        itemIndex: pairedSecondRecord.itemIndex,
                        itemName: pairedSecondRecord.name,
                        angle: pairedSecondRecord.angle,
                        fromRadialDistanceMm: pairedSecondOldRadius,
                        toRadialDistanceMm:
                            pairedSecondRecord.radialDistanceMm,
                        radialDeltaMm: chosenPairMove.secondDeltaMm,
                        xMm: pairedSecondRecord.xMm,
                        yMm: pairedSecondRecord.yMm
                    });
                }

                refreshOptimizerBounds(itemRecords, paddingPt);
                currentMeasure = measureOptimizerCollisions(itemRecords, -1,
                    null, null);
                markLabelIconParticipants(currentMeasure, itemRecords);
                adjustments.push({
                    paired: true,
                    triggerCollisionType: "paired-search",
                    collisionCountBefore:
                        pairedMeasureBefore.collisions.length,
                    collisionCountAfter:
                        chosenPairMove.measure.collisions.length,
                    overlapAreaPt2Before:
                        pairedMeasureBefore.overlapAreaPt2,
                    overlapAreaPt2After:
                        chosenPairMove.measure.overlapAreaPt2,
                    items: pairedMoveItems
                });
                pairedAdjustmentCount++;
                iterationCount++;
                continue;
            }

            var movedRecord = itemRecords[chosenMove.recordIndex];
            var oldRadiusMm = movedRecord.radialDistanceMm;
            movedRecord.itemGroup.translate(chosenMove.deltaXPt,
                chosenMove.deltaYPt);
            movedRecord.radialDistanceMm += chosenMove.radialDeltaMm;
            movedRecord.radialAdjustmentMm += chosenMove.radialDeltaMm;
            var itemRadians = movedRecord.angle * Math.PI / 180;
            movedRecord.xMm = settings.centerXmm +
                movedRecord.radialDistanceMm * Math.cos(itemRadians);
            movedRecord.yMm = settings.centerYmm -
                movedRecord.radialDistanceMm * Math.sin(itemRadians);
            movedRecord.bounds = readOptimizerBounds(movedRecord.textFrame,
                paddingPt);

            adjustments.push({
                triggerCollisionType: chosenMove.triggerCollisionType,
                categoryIndex: movedRecord.categoryIndex,
                categoryName: movedRecord.categoryName,
                itemIndex: movedRecord.itemIndex,
                itemName: movedRecord.name,
                angle: movedRecord.angle,
                fromRadialDistanceMm: oldRadiusMm,
                toRadialDistanceMm: movedRecord.radialDistanceMm,
                radialDeltaMm: chosenMove.radialDeltaMm,
                xMm: movedRecord.xMm,
                yMm: movedRecord.yMm
            });
            iterationCount++;

            // Re-read every label after each successful move. This catches
            // newly created overlaps as well as the collision just addressed.
            for (recordIndex = 0; recordIndex < itemRecords.length;
                recordIndex++) {
                itemRecords[recordIndex].bounds = readOptimizerBounds(
                    itemRecords[recordIndex].textFrame, paddingPt);
                itemRecords[recordIndex].iconBounds = readOptimizerBounds(
                    itemRecords[recordIndex].iconPath, paddingPt);
            }
            currentMeasure = measureOptimizerCollisions(itemRecords, -1,
                null, null);
            markLabelIconParticipants(currentMeasure, itemRecords);
        }

        stoppedForIterationLimit = currentMeasure.collisions.length > 0 &&
            iterationCount >= acceptedAdjustmentLimit;
        var unresolvedCollisions = [];
        for (collisionIndex = 0;
            collisionIndex < currentMeasure.collisions.length;
            collisionIndex++) {
            var finalCollision = currentMeasure.collisions[collisionIndex];
            unresolvedCollisions.push(makeCollisionReport(finalCollision,
                itemRecords, collisionReason(finalCollision, itemRecords,
                    maxRadialAdjustmentMm, adjustmentStepMm,
                    stoppedForIterationLimit)));
        }

        var labelLabelInitialCount = 0;
        var labelIconInitialCount = 0;
        for (collisionIndex = 0;
            collisionIndex < initialMeasure.collisions.length;
            collisionIndex++) {
            if (initialMeasure.collisions[collisionIndex].collisionType ===
                "label-label") {
                labelLabelInitialCount++;
            } else {
                labelIconInitialCount++;
            }
        }
        var labelLabelUnresolvedCount = 0;
        var labelIconUnresolvedCount = 0;
        for (collisionIndex = 0;
            collisionIndex < currentMeasure.collisions.length;
            collisionIndex++) {
            if (currentMeasure.collisions[collisionIndex].collisionType ===
                "label-label") {
                labelLabelUnresolvedCount++;
            } else {
                labelIconUnresolvedCount++;
            }
        }

        report = {
            success: currentMeasure.collisions.length === 0,
            initialCollisionCount: initialCollisions.length,
            initialLabelLabelCollisionCount: labelLabelInitialCount,
            initialLabelIconCollisionCount: labelIconInitialCount,
            unresolvedCollisionCount: unresolvedCollisions.length,
            unresolvedLabelLabelCollisionCount: labelLabelUnresolvedCount,
            unresolvedLabelIconCollisionCount: labelIconUnresolvedCount,
            iterations: iterationCount,
            acceptedAdjustmentCount: iterationCount,
            pairedSearchInvocationCount: pairedSearchInvocationCount,
            pairedSearchTrialCount: pairedSearchTrialCount,
            pairedAdjustmentCount: pairedAdjustmentCount,
            maximumAcceptedAdjustments: 10,
            detectedCollisions: initialCollisions,
            adjustments: adjustments,
            unresolvedCollisions: unresolvedCollisions,
            adjustedLayout: copyOptimizerLayout(layoutCategories, itemRecords)
        };
    } finally {
        app.coordinateSystem = previousCoordinateSystem;
    }

    return report;
}
