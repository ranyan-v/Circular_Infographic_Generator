/*
 * Circular Infographic Generator
 * Item Label Layout Optimization
 *
 * Detects item-label bounding-box overlaps and moves automatic item groups
 * radially. Input layout coordinates and all distance settings are in mm;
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
 *     maxIterations: optional nonnegative integer (default 100)
 * }
 *
 * The returned report contains an adjusted layout, initial collisions,
 * applied adjustments, and final unresolved collisions. This module does not
 * display dialogs.
 */

function optimizeItemLabelCollisions(layoutCategories, itemsGroup, options) {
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

    function measureOptimizerCollisions(records, overrideIndex,
        overrideBounds) {
        var collisions = [];
        var overlapAreaPt2 = 0;
        var firstIndex;
        var secondIndex;
        for (firstIndex = 0; firstIndex < records.length; firstIndex++) {
            var firstBounds = (firstIndex === overrideIndex) ?
                overrideBounds : records[firstIndex].bounds;
            for (secondIndex = firstIndex + 1;
                secondIndex < records.length; secondIndex++) {
                var secondBounds = (secondIndex === overrideIndex) ?
                    overrideBounds : records[secondIndex].bounds;
                var overlapWidth = Math.min(firstBounds.right,
                    secondBounds.right) - Math.max(firstBounds.left,
                    secondBounds.left);
                var overlapHeight = Math.min(firstBounds.top,
                    secondBounds.top) - Math.max(firstBounds.bottom,
                    secondBounds.bottom);
                if (overlapWidth > 0 && overlapHeight > 0) {
                    var area = overlapWidth * overlapHeight;
                    collisions.push({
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
        if (candidate.collisions.length < current.collisions.length) {
            return true;
        }
        return candidate.collisions.length === current.collisions.length &&
            candidate.overlapAreaPt2 < current.overlapAreaPt2 - 0.000001;
    }

    function makeCollisionReport(collision, records, reason) {
        var first = records[collision.firstRecordIndex];
        var second = records[collision.secondRecordIndex];
        var pointsToMm = 25.4 / 72;
        return {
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
        var remainingLimit = maxAdjustmentMm -
            Math.abs(record.radialAdjustmentMm);
        var available = Math.min(stepMm, remainingLimit);
        if (direction < 0) {
            available = Math.min(available,
                record.radialDistanceMm - 0.000001);
        }
        return available > 0;
    }

    function directionOffsetMm(record, direction, maxAdjustmentMm,
        stepMm) {
        var remainingLimit = maxAdjustmentMm -
            Math.abs(record.radialAdjustmentMm);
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

    function collisionReason(collision, records, maxAdjustmentMm,
        stepMm, iterationLimitReached) {
        var first = records[collision.firstRecordIndex];
        var second = records[collision.secondRecordIndex];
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

    requireFiniteOptimizerNumber(collisionPaddingMm,
        "Collision padding in millimeters");
    requireFiniteOptimizerNumber(adjustmentStepMm,
        "Adjustment step in millimeters");
    requireFiniteOptimizerNumber(maxRadialAdjustmentMm,
        "Maximum radial adjustment in millimeters");
    requireFiniteOptimizerNumber(maxIterations, "Iteration limit");
    if (collisionPaddingMm < 0 || adjustmentStepMm <= 0 ||
        maxRadialAdjustmentMm < 0 || maxIterations < 0 ||
        Math.floor(maxIterations) !== maxIterations) {
        throw new Error("Invalid collision optimization settings.");
    }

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
                itemGroup.textFrames.length !== 1) {
                throw new Error("Could not find the item group and its single " +
                    "text label: " + expectedItemName);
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
                radialAdjustmentMm: 0,
                isManual: item.isManual,
                itemGroup: itemGroup,
                textFrame: itemGroup.textFrames[0]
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
        var recordIndex;
        for (recordIndex = 0; recordIndex < itemRecords.length;
            recordIndex++) {
            itemRecords[recordIndex].bounds = readOptimizerBounds(
                itemRecords[recordIndex].textFrame, paddingPt);
        }

        var initialMeasure = measureOptimizerCollisions(itemRecords, -1, null);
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
        var stoppedForIterationLimit = false;
        var currentMeasure = initialMeasure;

        while (currentMeasure.collisions.length > 0 &&
            iterationCount < maxIterations) {
            var chosenMove = null;
            var collisionScanIndex;

            // Pair order is layout order. For a pair of automatic items, try
            // the later item first; a manual item is never a move candidate.
            for (collisionScanIndex = 0;
                collisionScanIndex < currentMeasure.collisions.length &&
                chosenMove === null; collisionScanIndex++) {
                var collision = currentMeasure.collisions[collisionScanIndex];
                var candidateRecordIndices = [];
                var firstRecordIndex = collision.firstRecordIndex;
                var secondRecordIndex = collision.secondRecordIndex;
                if (!itemRecords[secondRecordIndex].isManual) {
                    candidateRecordIndices.push(secondRecordIndex);
                }
                if (!itemRecords[firstRecordIndex].isManual) {
                    candidateRecordIndices.push(firstRecordIndex);
                }

                var candidateChoice = null;
                var candidateRecordPosition;
                for (candidateRecordPosition = 0;
                    candidateRecordPosition < candidateRecordIndices.length;
                    candidateRecordPosition++) {
                    var moveRecordIndex =
                        candidateRecordIndices[candidateRecordPosition];
                    var moveRecord = itemRecords[moveRecordIndex];
                    var directionIndex;
                    // Outward is the deterministic tie-break preference.
                    for (directionIndex = 0; directionIndex < 2;
                        directionIndex++) {
                        var direction = (directionIndex === 0) ? 1 : -1;
                        if (!hasRadialRoom(moveRecord, direction,
                            maxRadialAdjustmentMm, adjustmentStepMm)) {
                            continue;
                        }
                        var radialDeltaMm = directionOffsetMm(moveRecord,
                            direction, maxRadialAdjustmentMm,
                            adjustmentStepMm);
                        var radians = moveRecord.angle * Math.PI / 180;
                        var deltaXPt = radialDeltaMm * mmToPoints *
                            Math.cos(radians);
                        var deltaYPt = -radialDeltaMm * mmToPoints *
                            Math.sin(radians);
                        var candidateBounds = translateOptimizerBounds(
                            moveRecord.bounds, deltaXPt, deltaYPt);
                        var candidateMeasure = measureOptimizerCollisions(
                            itemRecords, moveRecordIndex, candidateBounds);
                        if (scoreIsBetter(candidateMeasure, currentMeasure) &&
                            (candidateChoice === null ||
                                scoreIsBetter(candidateMeasure,
                                    candidateChoice.measure))) {
                            candidateChoice = {
                                recordIndex: moveRecordIndex,
                                radialDeltaMm: radialDeltaMm,
                                deltaXPt: deltaXPt,
                                deltaYPt: deltaYPt,
                                measure: candidateMeasure
                            };
                        }
                    }
                }
                if (candidateChoice !== null) {
                    chosenMove = candidateChoice;
                }
            }

            if (chosenMove === null) {
                break;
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
            }
            currentMeasure = measureOptimizerCollisions(itemRecords, -1, null);
        }

        stoppedForIterationLimit = currentMeasure.collisions.length > 0 &&
            iterationCount >= maxIterations;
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

        report = {
            success: unresolvedCollisions.length === 0,
            initialCollisionCount: initialCollisions.length,
            unresolvedCollisionCount: unresolvedCollisions.length,
            iterations: iterationCount,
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
