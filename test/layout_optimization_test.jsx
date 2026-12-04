(function runLayoutOptimizationTests_2026() {
#include "../src/item_layout.jsx"
#include "../src/item_drawing.jsx"
#include "../src/layout_optimization.jsx"

    function assertLayoutOptimization(condition, message) {
        if (!condition) {
            throw new Error("Layout optimization test failed: " + message);
        }
    }

    function getOptimizationArtboardCenterMm(documentRef) {
        var artboard = documentRef.artboards[
            documentRef.artboards.getActiveArtboardIndex()
        ];
        var rect = artboard.artboardRect;
        var topLeft = documentRef.convertCoordinate(
            [rect[0], rect[1]],
            CoordinateSystem.DOCUMENTCOORDINATESYSTEM,
            CoordinateSystem.ARTBOARDCOORDINATESYSTEM
        );
        var bottomRight = documentRef.convertCoordinate(
            [rect[2], rect[3]],
            CoordinateSystem.DOCUMENTCOORDINATESYSTEM,
            CoordinateSystem.ARTBOARDCOORDINATESYSTEM
        );
        var pointsToMm = 25.4 / 72;
        return {
            x: ((topLeft[0] + bottomRight[0]) / 2) * pointsToMm,
            y: ((topLeft[1] + bottomRight[1]) / 2) * pointsToMm
        };
    }

    function createOptimizationLayout(categories, center) {
        return calculateItemLayout(categories, {
            centerXmm: center.x,
            centerYmm: center.y,
            itemRadiusMm: 25,
            itemGapDegrees: 0
        });
    }

    function drawOptimizationItems(layout, textOffsetMm) {
        return drawItemLayouts(layout, {
            iconDiameterMm: 8,
            iconStrokeWidthMm: 0.5,
            iconStrokeColor: [35, 74, 120],
            iconFillColor: [220, 235, 250],
            textColor: [25, 35, 50],
            fontSizePt: 10,
            textOffsetMm: (typeof textOffsetMm === "number") ?
                textOffsetMm : 2
        });
    }

    function findOptimizationGroup(collection, expectedName) {
        var groupIndex;
        for (groupIndex = 0; groupIndex < collection.length; groupIndex++) {
            if (collection[groupIndex].name === expectedName) {
                return collection[groupIndex];
            }
        }
        return null;
    }

    function findOptimizationItemGroup(rootGroup, categoryIndex,
        categoryName, itemIndex, itemName) {
        var categoryGroup = findOptimizationGroup(rootGroup.groupItems,
            "Category " + String(categoryIndex) + " - " + categoryName);
        if (categoryGroup === null) {
            return null;
        }
        return findOptimizationGroup(categoryGroup.groupItems,
            "Item " + String(itemIndex) + " - " + itemName);
    }

    function labelToIconGap(itemGroup) {
        var iconBounds = itemGroup.pathItems[0].geometricBounds;
        var labelBounds = itemGroup.textFrames[0].geometricBounds;
        return labelBounds[0] - iconBounds[2];
    }

    function setOptimizationItemRadius(item, center, radiusMm) {
        var radians = item.angle * Math.PI / 180;
        item.radialDistanceMm = radiusMm;
        item.xMm = center.x + radiusMm * Math.cos(radians);
        item.yMm = center.y - radiusMm * Math.sin(radians);
    }

    function commonOptimizationOptions(center) {
        return {
            centerXmm: center.x,
            centerYmm: center.y,
            collisionPaddingMm: 0,
            adjustmentStepMm: 2,
            maxRadialAdjustmentMm: 30,
            maxIterations: 60
        };
    }

    function runPairedMoveRegression(center) {
        var categories = [
            {
                categoryIndex: 20,
                name: "Paired A",
                startAngle: -2,
                endAngle: 2,
                items: [{ itemIndex: 1, name: "Overlap Label" }]
            },
            {
                categoryIndex: 21,
                name: "Paired B",
                startAngle: -1,
                endAngle: 3,
                items: [{ itemIndex: 1, name: "Overlap Label" }]
            },
            {
                categoryIndex: 22,
                name: "Fixed Manual",
                startAngle: 175,
                endAngle: 185,
                items: [{
                    itemIndex: 1,
                    name: "Manual Anchor",
                    manualAngle: 180
                }]
            }
        ];
        var layout = createOptimizationLayout(categories, center);
        var itemsGroup = drawOptimizationItems(layout);
        var manualGroup = findOptimizationItemGroup(itemsGroup, 22,
            "Fixed Manual", 1, "Manual Anchor");
        var manualBounds = manualGroup.geometricBounds.toString();
        var firstGroup = findOptimizationItemGroup(itemsGroup, 20,
            "Paired A", 1, "Overlap Label");
        var secondGroup = findOptimizationItemGroup(itemsGroup, 21,
            "Paired B", 1, "Overlap Label");
        var firstGap = labelToIconGap(firstGroup);
        var secondGap = labelToIconGap(secondGroup);
        var firstBounds = firstGroup.geometricBounds;
        var secondBounds = secondGroup.geometricBounds;
        var options = commonOptimizationOptions(center);
        var report = optimizeItemLabelCollisions(layout, itemsGroup, options);
        return {
            layout: layout,
            itemsGroup: itemsGroup,
            firstGroup: firstGroup,
            secondGroup: secondGroup,
            manualGroup: manualGroup,
            manualBounds: manualBounds,
            firstGap: firstGap,
            secondGap: secondGap,
            firstBounds: [firstBounds[0], firstBounds[1],
                firstBounds[2], firstBounds[3]],
            secondBounds: [secondBounds[0], secondBounds[1],
                secondBounds[2], secondBounds[3]],
            report: report
        };
    }

    function runGlobalBestSingleMoveRegression(center) {
        var categories = [
            {
                categoryIndex: 90,
                name: "First Automatic",
                startAngle: -5,
                endAngle: 5,
                items: [{
                    itemIndex: 1,
                    name: "Long Label That Remains Overlapped"
                }]
            },
            {
                categoryIndex: 91,
                name: "First Manual",
                startAngle: -5,
                endAngle: 5,
                items: [{
                    itemIndex: 1,
                    name: "Long Label That Remains Overlapped",
                    manualAngle: 0
                }]
            },
            {
                categoryIndex: 92,
                name: "Second Automatic",
                startAngle: 175,
                endAngle: 185,
                items: [{ itemIndex: 1, name: "B" }]
            },
            {
                categoryIndex: 93,
                name: "Second Manual",
                startAngle: 175,
                endAngle: 185,
                items: [{
                    itemIndex: 1,
                    name: "B",
                    manualAngle: 180
                }]
            }
        ];
        var layout = createOptimizationLayout(categories, center);
        var itemsGroup = drawOptimizationItems(layout, 6);
        var firstAutomaticGroup = findOptimizationItemGroup(itemsGroup, 90,
            "First Automatic", 1, "Long Label That Remains Overlapped");
        var secondAutomaticGroup = findOptimizationItemGroup(itemsGroup, 92,
            "Second Automatic", 1, "B");
        var firstBounds = firstAutomaticGroup.textFrames[0].geometricBounds;
        var secondBounds = secondAutomaticGroup.textFrames[0].geometricBounds;
        var pointsToMm = 25.4 / 72;
        var firstWidthMm = Math.abs(firstBounds[2] - firstBounds[0]) *
            pointsToMm;
        var secondWidthMm = Math.abs(secondBounds[2] - secondBounds[0]) *
            pointsToMm;
        assertLayoutOptimization(firstWidthMm > 5.1 && secondWidthMm < 5,
            "the global-best fixture needs one long label and one short label");
        var options = commonOptimizationOptions(center);
        options.adjustmentStepMm = 5;
        options.maxRadialAdjustmentMm = 20;
        options.maxIterations = 1;
        var report = optimizeItemLabelCollisions(layout, itemsGroup, options);
        return {
            layout: layout,
            itemsGroup: itemsGroup,
            firstAutomaticGroup: firstAutomaticGroup,
            secondAutomaticGroup: secondAutomaticGroup,
            report: report
        };
    }

    function runRejectedPairedTrialRollbackRegression(center) {
        var categories = [
            {
                categoryIndex: 94,
                name: "Rollback Automatic",
                startAngle: -5,
                endAngle: 5,
                items: [{ itemIndex: 1, name: "A" }]
            },
            {
                categoryIndex: 95,
                name: "Rollback Manual",
                startAngle: -5,
                endAngle: 5,
                items: [{
                    itemIndex: 1,
                    name: "A",
                    manualAngle: 0
                }]
            }
        ];
        var layout = createOptimizationLayout(categories, center);
        var itemsGroup = drawOptimizationItems(layout);
        var movingGroup = findOptimizationItemGroup(itemsGroup, 94,
            "Rollback Automatic", 1, "A");
        var fixedGroup = findOptimizationItemGroup(itemsGroup, 95,
            "Rollback Manual", 1, "A");
        var previousCoordinates = app.coordinateSystem;
        var fixedBoundsBefore;
        try {
            app.coordinateSystem = CoordinateSystem.ARTBOARDCOORDINATESYSTEM;
            var movingBounds = movingGroup.textFrames[0].geometricBounds;
            var fixedFrame = fixedGroup.textFrames[0];
            fixedFrame.contents = "A fixed label that is deliberately wider " +
                "than every permitted radial trial movement";
            var wideBounds = fixedFrame.geometricBounds;
            var wideWidth = wideBounds[2] - wideBounds[0];
            var movingWidth = movingBounds[2] - movingBounds[0];
            var pointsToMm = 25.4 / 72;
            assertLayoutOptimization((wideWidth - movingWidth) * pointsToMm > 40,
                "the rollback fixture needs a fixed label wider than the full movement range");
            var movingCenterX = (movingBounds[0] + movingBounds[2]) / 2;
            moveOptimizationFrameTo(fixedFrame,
                movingCenterX - wideWidth / 2, movingBounds[1]);
            movingGroup.pathItems[0].translate(0, -1000);
            fixedGroup.pathItems[0].translate(0, -1000);
            fixedBoundsBefore = fixedGroup.geometricBounds.toString();
        } finally {
            app.coordinateSystem = previousCoordinates;
        }

        var movingGroupBoundsBefore = movingGroup.geometricBounds.toString();
        var movingTextBoundsBefore =
            movingGroup.textFrames[0].geometricBounds.toString();
        var movingIconBoundsBefore =
            movingGroup.pathItems[0].geometricBounds.toString();
        var options = commonOptimizationOptions(center);
        options.adjustmentStepMm = 5;
        options.maxRadialAdjustmentMm = 20;
        options.maxIterations = 10;
        var report = optimizeItemLabelCollisions(layout, itemsGroup, options);
        return {
            movingGroup: movingGroup,
            fixedGroup: fixedGroup,
            fixedBoundsBefore: fixedBoundsBefore,
            movingGroupBoundsBefore: movingGroupBoundsBefore,
            movingTextBoundsBefore: movingTextBoundsBefore,
            movingIconBoundsBefore: movingIconBoundsBefore,
            report: report
        };
    }

    function assertGroupBoundsMatchCommittedMoves(group, initialBounds,
        report, categoryIndex) {
        var expectedXPt = 0;
        var expectedYPt = 0;
        var pointsPerMm = 72 / 25.4;
        var adjustmentIndex;
        for (adjustmentIndex = 0;
            adjustmentIndex < report.adjustments.length; adjustmentIndex++) {
            var adjustment = report.adjustments[adjustmentIndex];
            var movedItems = adjustment.paired ? adjustment.items :
                [adjustment];
            var itemIndex;
            for (itemIndex = 0; itemIndex < movedItems.length; itemIndex++) {
                var movedItem = movedItems[itemIndex];
                if (movedItem.categoryIndex === categoryIndex) {
                    var radians = movedItem.angle * Math.PI / 180;
                    expectedXPt += movedItem.radialDeltaMm * pointsPerMm *
                        Math.cos(radians);
                    expectedYPt += -movedItem.radialDeltaMm * pointsPerMm *
                        Math.sin(radians);
                }
            }
        }
        var actualBounds = group.geometricBounds;
        var boundIndex;
        for (boundIndex = 0; boundIndex < 4; boundIndex++) {
            var expectedBound = initialBounds[boundIndex] +
                ((boundIndex === 0 || boundIndex === 2) ?
                    expectedXPt : expectedYPt);
            assertLayoutOptimization(Math.abs(actualBounds[boundIndex] -
                expectedBound) < 0.01,
                "the group bounds should contain committed moves only; rejected paired trials must restore their translations");
        }
    }

    function moveOptimizationFrameTo(frame, leftPt, topPt) {
        var bounds = frame.geometricBounds;
        frame.translate(leftPt - bounds[0], topPt - bounds[1]);
    }

    function runSingleItemBoundaryCase(center, currentAdjustmentMm,
        testSingleMove) {
        var itemAngle = (currentAdjustmentMm > 0) ? 0 : 180;
        var currentRadiusMm = 25 + currentAdjustmentMm;
        var categories = [
            {
                categoryIndex: 80,
                name: "Boundary Automatic",
                startAngle: itemAngle - 5,
                endAngle: itemAngle + 5,
                items: [{ itemIndex: 1, name: "A" }]
            },
            {
                categoryIndex: 81,
                name: "Boundary Manual",
                startAngle: itemAngle - 5,
                endAngle: itemAngle + 5,
                items: [{
                    itemIndex: 1,
                    name: "A",
                    manualAngle: itemAngle
                }]
            }
        ];
        var layout = createOptimizationLayout(categories, center);
        setOptimizationItemRadius(layout[0].items[0], center,
            currentRadiusMm);
        setOptimizationItemRadius(layout[1].items[0], center,
            currentRadiusMm);
        var itemsGroup = drawOptimizationItems(layout);
        var movingGroup = findOptimizationItemGroup(itemsGroup, 80,
            "Boundary Automatic", 1, "A");
        var fixedGroup = findOptimizationItemGroup(itemsGroup, 81,
            "Boundary Manual", 1, "A");
        var movingFrame = movingGroup.textFrames[0];
        var fixedFrame = fixedGroup.textFrames[0];
        var movingBounds;
        var pointsPerMm = 72 / 25.4;
        var manualBoundsBefore;
        var previousCoordinates = app.coordinateSystem;
        try {
            app.coordinateSystem = CoordinateSystem.ARTBOARDCOORDINATESYSTEM;
            movingBounds = movingFrame.geometricBounds;
            if (!testSingleMove) {
                fixedFrame.contents = "Manual Boundary Obstacle";
                var obstacleBounds = fixedFrame.geometricBounds;
                var obstacleWidthPt = obstacleBounds[2] - obstacleBounds[0];
                var obstacleRightPt = movingBounds[0] +
                    0.5 * pointsPerMm;
                moveOptimizationFrameTo(fixedFrame,
                    obstacleRightPt - obstacleWidthPt, movingBounds[1]);
            }
            // Icons are moved off the text test area so the fixture measures
            // label-label movement only; group movement remains real.
            movingGroup.pathItems[0].translate(0, -1000);
            fixedGroup.pathItems[0].translate(0, -1000);
            manualBoundsBefore = fixedGroup.geometricBounds.toString();
        } finally {
            app.coordinateSystem = previousCoordinates;
        }

        var options = commonOptimizationOptions(center);
        options.adjustmentStepMm = 5;
        options.maxRadialAdjustmentMm = 20;
        options.maxIterations = 10;
        // Test-only seed places the automatic record at the specified edge
        // of its original-radius adjustment range.
        options._testInitialRadialAdjustmentMm = currentAdjustmentMm;
        var report = optimizeItemLabelCollisions(layout, itemsGroup, options);
        return {
            layout: layout,
            report: report,
            itemsGroup: itemsGroup,
            fixedGroup: fixedGroup,
            manualBoundsBefore: manualBoundsBefore,
            currentAdjustmentMm: currentAdjustmentMm,
            currentRadiusMm: currentRadiusMm,
            testSingleMove: testSingleMove
        };
    }

    function assertSingleItemBoundaryCase(result, expectedDeltaMm) {
        var report = result.report;
        var manualItem = report.adjustedLayout[1].items[0];
        assertLayoutOptimization(
            report.initialLabelLabelCollisionCount === 1 &&
            report.initialLabelIconCollisionCount === 0,
            "each single-item boundary fixture should start with one label collision");
        assertLayoutOptimization(result.fixedGroup.geometricBounds.toString() ===
            result.manualBoundsBefore && manualItem.isManual === true &&
            manualItem.angle === result.layout[1].items[0].angle &&
            manualItem.radialDistanceMm === result.layout[1].items[0].radialDistanceMm,
            "the manual item must remain fixed during boundary optimization");
        assertLayoutOptimization(
            report.adjustedLayout[0].startAngle === result.layout[0].startAngle &&
            report.adjustedLayout[0].endAngle === result.layout[0].endAngle &&
            report.adjustedLayout[1].startAngle === result.layout[1].startAngle &&
            report.adjustedLayout[1].endAngle === result.layout[1].endAngle,
            "single-item radial movement must preserve category boundaries");

        if (result.testSingleMove) {
            var adjustment = report.adjustments[0];
            assertLayoutOptimization(report.success &&
                report.unresolvedCollisionCount === 0 &&
                report.adjustments.length === 1,
                "the permitted boundary step should resolve the fixture");
            assertLayoutOptimization(
                adjustment.categoryIndex === 80 &&
                adjustment.radialDeltaMm === expectedDeltaMm &&
                typeof adjustment.paired === "undefined" &&
                report.pairedSearchInvocationCount === 0 &&
                report.pairedAdjustmentCount === 0,
                "the boundary step must be accepted by single-item search without paired fallback");
            assertLayoutOptimization(Math.abs(
                result.currentAdjustmentMm + adjustment.radialDeltaMm) <= 20 &&
                Math.abs(adjustment.toRadialDistanceMm -
                    (result.currentRadiusMm + expectedDeltaMm)) < 0.000001,
                "the single-item move must remain within 20 mm of the original radius");
        } else {
            assertLayoutOptimization(!report.success &&
                report.unresolvedCollisionCount === 1 &&
                report.adjustments.length === 0 &&
                report.pairedAdjustmentCount === 0,
                "a collision resolvable only by crossing the boundary must remain unresolved");
        }
    }
    function assertPairedReportsDeterministic(firstReport, secondReport) {
        assertLayoutOptimization(
            firstReport.initialCollisionCount ===
                secondReport.initialCollisionCount &&
            firstReport.acceptedAdjustmentCount ===
                secondReport.acceptedAdjustmentCount &&
            firstReport.pairedSearchTrialCount ===
                secondReport.pairedSearchTrialCount &&
            firstReport.adjustments.length === secondReport.adjustments.length,
            "paired search should produce repeatable counts");
        var adjustmentIndex;
        for (adjustmentIndex = 0;
            adjustmentIndex < firstReport.adjustments.length;
            adjustmentIndex++) {
            var firstAdjustment = firstReport.adjustments[adjustmentIndex];
            var secondAdjustment = secondReport.adjustments[adjustmentIndex];
            assertLayoutOptimization(firstAdjustment.paired ===
                secondAdjustment.paired,
                "paired search should preserve its operation sequence");
            if (firstAdjustment.paired) {
                assertLayoutOptimization(
                    firstAdjustment.items.length === secondAdjustment.items.length,
                    "paired search should move the same number of items");
                var itemIndex;
                for (itemIndex = 0; itemIndex < firstAdjustment.items.length;
                    itemIndex++) {
                    assertLayoutOptimization(
                        firstAdjustment.items[itemIndex].categoryIndex ===
                            secondAdjustment.items[itemIndex].categoryIndex &&
                        firstAdjustment.items[itemIndex].radialDeltaMm ===
                            secondAdjustment.items[itemIndex].radialDeltaMm,
                        "paired search should choose identical movements");
                }
            } else {
                assertLayoutOptimization(
                    firstAdjustment.categoryIndex ===
                        secondAdjustment.categoryIndex &&
                    firstAdjustment.radialDeltaMm ===
                        secondAdjustment.radialDeltaMm,
                    "single-item movements around paired search should be deterministic");
            }
        }
    }

    if (app.documents.length === 0) {
        throw new Error("Open an Illustrator document with a visible artboard " +
            "before running this test.");
    }

    var previousCoordinateSystem = app.coordinateSystem;
    var testError;
    var automaticReport_2026;
    var iterationLimitReport_2026;
    var mixedReport_2026;
    var manualReport_2026;
    var separatedReport_2026;
    var automaticLayout_2026;
    var mixedLayout_2026;
    var manualLayout_2026;
    var automaticItemsGroup_2026;
    var mixedItemsGroup_2026;
    var manualItemsGroup_2026;
    var separatedItemsGroup_2026;
    var coordinateSystemBeforeOptimization_2026;
    var coordinateSystemAfterOptimization_2026;
    try {
        app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
        var documentRef_2026 = app.activeDocument;
        var artboardCenter_2026 =
            getOptimizationArtboardCenterMm(documentRef_2026);

        var automaticCenter_2026 = {
            x: artboardCenter_2026.x - 40,
            y: artboardCenter_2026.y
        };
        var automaticCategories_2026 = [
            {
                categoryIndex: 1,
                name: "Auto One",
                startAngle: -2,
                endAngle: 2,
                items: [{ itemIndex: 1, name: "Overlap Label" }]
            },
            {
                categoryIndex: 2,
                name: "Auto Two",
                startAngle: -1,
                endAngle: 3,
                items: [{ itemIndex: 1, name: "Overlap Label" }]
            }
        ];
        automaticLayout_2026 = createOptimizationLayout(
            automaticCategories_2026, automaticCenter_2026);
        automaticItemsGroup_2026 = drawOptimizationItems(
            automaticLayout_2026);
        var automaticBeforeGap_2026 = labelToIconGap(
            findOptimizationItemGroup(automaticItemsGroup_2026,
                2, "Auto Two", 1, "Overlap Label"));
        var automaticOptions_2026 =
            commonOptimizationOptions(automaticCenter_2026);
        automaticOptions_2026.maxRadialAdjustmentMm = 30;
        var noMoveOptions_2026 = commonOptimizationOptions(automaticCenter_2026);
        noMoveOptions_2026.maxIterations = 0;
        iterationLimitReport_2026 = optimizeItemLabelCollisions(
            automaticLayout_2026, automaticItemsGroup_2026,
            noMoveOptions_2026);
        assertLayoutOptimization(iterationLimitReport_2026.adjustments.length === 0,
            "a zero iteration limit must not move any item");
        assertLayoutOptimization(
            iterationLimitReport_2026.unresolvedCollisions.length > 0 &&
                iterationLimitReport_2026.unresolvedCollisions[0].reason ===
                    "iteration-limit",
            "collisions remaining at the iteration limit should be reported");

        coordinateSystemBeforeOptimization_2026 = app.coordinateSystem;
        automaticReport_2026 = optimizeItemLabelCollisions(
            automaticLayout_2026, automaticItemsGroup_2026,
            automaticOptions_2026);
        coordinateSystemAfterOptimization_2026 = app.coordinateSystem;

        assertLayoutOptimization(automaticReport_2026.initialCollisionCount > 0,
            "nearby automatic labels should be detected as overlapping");
        assertLayoutOptimization(automaticReport_2026.adjustments.length > 0,
            "automatic labels should be moved when a useful radial step exists");
        assertLayoutOptimization(automaticReport_2026.success,
            "the automatic overlap example should resolve within its limit");
        assertLayoutOptimization(
            automaticReport_2026.pairedSearchInvocationCount > 0 &&
            automaticReport_2026.pairedAdjustmentCount > 0,
            "the stalled single-item search should use paired movement fallback");
        assertLayoutOptimization(
            automaticReport_2026.acceptedAdjustmentCount <= 10 &&
            automaticReport_2026.iterations ===
                automaticReport_2026.acceptedAdjustmentCount,
            "accepted single and paired moves must share the ten-adjustment limit");
        assertLayoutOptimization(
            coordinateSystemBeforeOptimization_2026 ===
                coordinateSystemAfterOptimization_2026,
            "optimizer should restore the caller's coordinate system");

        var movedAutomatic_2026 = automaticReport_2026.adjustments[0];
        var movedAutomaticGroup_2026 = findOptimizationItemGroup(
            automaticItemsGroup_2026, movedAutomatic_2026.categoryIndex,
            movedAutomatic_2026.categoryName, movedAutomatic_2026.itemIndex,
            movedAutomatic_2026.itemName);
        assertLayoutOptimization(movedAutomaticGroup_2026 !== null &&
            movedAutomaticGroup_2026.pathItems.length === 1 &&
            movedAutomaticGroup_2026.textFrames.length === 1,
            "item identity and icon/label group structure should be preserved");
        assertLayoutOptimization(Math.abs(labelToIconGap(
            movedAutomaticGroup_2026) - automaticBeforeGap_2026) < 0.1,
            "moving the item group should preserve icon-to-label spacing");
        assertLayoutOptimization(automaticLayout_2026[1].items[0].angle ===
            automaticCategories_2026[1].startAngle + 2,
            "the source layout should not be mutated by optimization");
        assertLayoutOptimization(
            automaticReport_2026.adjustedLayout[0].startAngle ===
                automaticLayout_2026[0].startAngle &&
            automaticReport_2026.adjustedLayout[0].endAngle ===
                automaticLayout_2026[0].endAngle &&
            automaticReport_2026.adjustedLayout[1].startAngle ===
                automaticLayout_2026[1].startAngle &&
            automaticReport_2026.adjustedLayout[1].endAngle ===
                automaticLayout_2026[1].endAngle,
            "optimization must preserve category angle boundaries");
        var automaticAdjustmentIndex;
        for (automaticAdjustmentIndex = 0;
            automaticAdjustmentIndex < automaticReport_2026.adjustments.length;
            automaticAdjustmentIndex++) {
            var automaticAdjustment =
                automaticReport_2026.adjustments[automaticAdjustmentIndex];
            var automaticMovedItems = automaticAdjustment.paired ?
                automaticAdjustment.items : [automaticAdjustment];
            var automaticMovedIndex;
            for (automaticMovedIndex = 0;
                automaticMovedIndex < automaticMovedItems.length;
                automaticMovedIndex++) {
                var automaticMovedItem =
                    automaticMovedItems[automaticMovedIndex];
                var sourceCategoryIndex =
                    (automaticMovedItem.categoryIndex === 1) ? 0 : 1;
                var sourceItem =
                    automaticLayout_2026[sourceCategoryIndex].items[0];
                assertLayoutOptimization(Math.abs(
                    automaticMovedItem.toRadialDistanceMm -
                        sourceItem.radialDistanceMm) <=
                        automaticOptions_2026.maxRadialAdjustmentMm + 0.000001,
                    "every automatic item's total movement must respect its limit");
                assertLayoutOptimization(
                    automaticMovedItem.angle === sourceItem.angle,
                    "each adjustment must preserve its original angle");
            }
        }

        var pairedRegressionCenter_2026 = {
            x: artboardCenter_2026.x,
            y: artboardCenter_2026.y + 45
        };
        var pairedRegressionFirst_2026 = runPairedMoveRegression(
            pairedRegressionCenter_2026);
        var pairedRegressionSecond_2026 = runPairedMoveRegression(
            pairedRegressionCenter_2026);
        var pairedRegressionReport_2026 =
            pairedRegressionFirst_2026.report;
        assertLayoutOptimization(pairedRegressionReport_2026.success &&
            pairedRegressionReport_2026.pairedSearchInvocationCount > 0 &&
            pairedRegressionReport_2026.pairedAdjustmentCount > 0,
            "the paired regression should reach fallback and resolve the coupled overlap");
        assertLayoutOptimization(
            pairedRegressionReport_2026.acceptedAdjustmentCount <= 10 &&
            pairedRegressionReport_2026.maximumAcceptedAdjustments === 10 &&
            pairedRegressionReport_2026.iterations ===
                pairedRegressionReport_2026.adjustments.length,
            "single and paired moves should share the ten accepted-adjustment limit");
        assertLayoutOptimization(
            pairedRegressionReport_2026.pairedSearchTrialCount >
                pairedRegressionReport_2026.pairedAdjustmentCount,
            "rejected paired trials must not count as accepted adjustments");
        assertLayoutOptimization(
            pairedRegressionFirst_2026.manualGroup.geometricBounds.toString() ===
                pairedRegressionFirst_2026.manualBounds &&
            pairedRegressionReport_2026.adjustedLayout[2].items[0].isManual ===
                true &&
            pairedRegressionReport_2026.adjustedLayout[2].items[0].angle ===
                pairedRegressionFirst_2026.layout[2].items[0].angle &&
            pairedRegressionReport_2026.adjustedLayout[2].items[0]
                .radialDistanceMm ===
                    pairedRegressionFirst_2026.layout[2].items[0]
                        .radialDistanceMm,
            "the manual item must remain fixed during paired search");
        assertLayoutOptimization(Math.abs(labelToIconGap(
            pairedRegressionFirst_2026.firstGroup) -
                pairedRegressionFirst_2026.firstGap) < 0.1 &&
            Math.abs(labelToIconGap(pairedRegressionFirst_2026.secondGroup) -
                pairedRegressionFirst_2026.secondGap) < 0.1,
            "paired movement must preserve both icon-to-label gaps");
        assertGroupBoundsMatchCommittedMoves(
            pairedRegressionFirst_2026.firstGroup,
            pairedRegressionFirst_2026.firstBounds,
            pairedRegressionReport_2026, 20);
        assertGroupBoundsMatchCommittedMoves(
            pairedRegressionFirst_2026.secondGroup,
            pairedRegressionFirst_2026.secondBounds,
            pairedRegressionReport_2026, 21);
        var pairedOperationFound_2026 = false;
        var pairedOperationIndex_2026;
        for (pairedOperationIndex_2026 = 0;
            pairedOperationIndex_2026 <
                pairedRegressionReport_2026.adjustments.length;
            pairedOperationIndex_2026++) {
            var pairedOperation_2026 =
                pairedRegressionReport_2026.adjustments[
                    pairedOperationIndex_2026];
            if (pairedOperation_2026.paired) {
                pairedOperationFound_2026 = true;
                var pairedCollisionCountImproved_2026 =
                    pairedOperation_2026.collisionCountAfter <
                    pairedOperation_2026.collisionCountBefore;
                var pairedOverlapAreaImproved_2026 =
                    pairedOperation_2026.collisionCountAfter ===
                        pairedOperation_2026.collisionCountBefore &&
                    pairedOperation_2026.overlapAreaPt2After <
                        pairedOperation_2026.overlapAreaPt2Before - 0.000001;
                assertLayoutOptimization(
                    pairedCollisionCountImproved_2026 ||
                        pairedOverlapAreaImproved_2026,
                    "an accepted paired trial must strictly improve the global lexicographic score");
                var pairedItemIndex_2026;
                for (pairedItemIndex_2026 = 0;
                    pairedItemIndex_2026 < pairedOperation_2026.items.length;
                    pairedItemIndex_2026++) {
                    var pairedItem_2026 = pairedOperation_2026.items[
                        pairedItemIndex_2026];
                    var pairedSourceIndex_2026 =
                        (pairedItem_2026.categoryIndex === 20) ? 0 : 1;
                    var pairedSourceItem_2026 = pairedRegressionFirst_2026
                        .layout[pairedSourceIndex_2026].items[0];
                    assertLayoutOptimization(
                        Math.abs(pairedItem_2026.toRadialDistanceMm -
                            pairedSourceItem_2026.radialDistanceMm) <=
                                20.000001 &&
                        Math.abs(pairedItem_2026.radialDeltaMm / 5 -
                            Math.round(pairedItem_2026.radialDeltaMm / 5)) <
                                0.000001 &&
                        pairedItem_2026.angle === pairedSourceItem_2026.angle,
                        "paired items must preserve angle and obey radial range and step");
                }
            }
        }
        assertLayoutOptimization(pairedOperationFound_2026,
            "the dedicated regression must contain an accepted paired movement");
        var pairedCategoryIndex_2026;
        for (pairedCategoryIndex_2026 = 0;
            pairedCategoryIndex_2026 <
                pairedRegressionFirst_2026.layout.length;
            pairedCategoryIndex_2026++) {
            assertLayoutOptimization(
                pairedRegressionReport_2026.adjustedLayout[
                    pairedCategoryIndex_2026].startAngle ===
                    pairedRegressionFirst_2026.layout[
                        pairedCategoryIndex_2026].startAngle &&
                pairedRegressionReport_2026.adjustedLayout[
                    pairedCategoryIndex_2026].endAngle ===
                    pairedRegressionFirst_2026.layout[
                        pairedCategoryIndex_2026].endAngle,
                "paired movement must preserve category boundaries");
        }
        assertPairedReportsDeterministic(pairedRegressionFirst_2026.report,
            pairedRegressionSecond_2026.report);

        var globalBestRegression_2026 = runGlobalBestSingleMoveRegression({
            x: artboardCenter_2026.x,
            y: artboardCenter_2026.y - 45
        });
        var globalBestReport_2026 = globalBestRegression_2026.report;
        assertLayoutOptimization(
            globalBestReport_2026.initialLabelLabelCollisionCount === 2 &&
            globalBestReport_2026.initialLabelIconCollisionCount === 0 &&
            globalBestReport_2026.detectedCollisions[0].firstItem
                .categoryIndex === 90 &&
            globalBestReport_2026.detectedCollisions[0].secondItem
                .categoryIndex === 91,
            "the first scanned collision should belong to the long-label candidate");
        assertLayoutOptimization(
            globalBestReport_2026.adjustments.length === 1 &&
            globalBestReport_2026.adjustments[0].categoryIndex === 92 &&
            globalBestReport_2026.adjustments[0].radialDeltaMm === 5 &&
            globalBestReport_2026.unresolvedCollisionCount === 1 &&
            globalBestReport_2026.unresolvedCollisions[0].firstItem
                .categoryIndex === 90 &&
            globalBestReport_2026.unresolvedCollisions[0].secondItem
                .categoryIndex === 91 &&
            globalBestReport_2026.pairedSearchInvocationCount === 0,
            "the optimizer should choose the later short-label move because it reduces global collision count best");

        var pairedRollbackRegression_2026 =
            runRejectedPairedTrialRollbackRegression({
                x: artboardCenter_2026.x,
                y: artboardCenter_2026.y + 90
            });
        var pairedRollbackReport_2026 =
            pairedRollbackRegression_2026.report;
        assertLayoutOptimization(
            pairedRollbackReport_2026.initialLabelLabelCollisionCount === 1 &&
            pairedRollbackReport_2026.pairedSearchTrialCount > 0 &&
            pairedRollbackReport_2026.pairedAdjustmentCount === 0 &&
            pairedRollbackReport_2026.adjustments.length === 0 &&
            pairedRollbackReport_2026.unresolvedCollisionCount === 1,
            "the rollback fixture should run paired trials and reject every candidate");
        assertLayoutOptimization(
            pairedRollbackRegression_2026.movingGroup.geometricBounds.toString() ===
                pairedRollbackRegression_2026.movingGroupBoundsBefore &&
            pairedRollbackRegression_2026.movingGroup.textFrames[0]
                .geometricBounds.toString() ===
                    pairedRollbackRegression_2026.movingTextBoundsBefore &&
            pairedRollbackRegression_2026.movingGroup.pathItems[0]
                .geometricBounds.toString() ===
                    pairedRollbackRegression_2026.movingIconBoundsBefore &&
            pairedRollbackRegression_2026.fixedGroup.geometricBounds.toString() ===
                pairedRollbackRegression_2026.fixedBoundsBefore,
            "rejected paired trials must restore the exact original path, text, and group bounds");

        var mixedCenter_2026 = {
            x: artboardCenter_2026.x,
            y: artboardCenter_2026.y
        };
        var mixedCategories_2026 = [
            {
                categoryIndex: 3,
                name: "Manual Fixed",
                startAngle: -5,
                endAngle: 5,
                items: [{
                    itemIndex: 1,
                    name: "A",
                    manualAngle: 0
                }]
            },
            {
                categoryIndex: 4,
                name: "Automatic Nearby",
                startAngle: -2,
                endAngle: 4,
                items: [{ itemIndex: 1, name: "A" }]
            }
        ];
        mixedLayout_2026 = createOptimizationLayout(mixedCategories_2026,
            mixedCenter_2026);
        mixedItemsGroup_2026 = drawOptimizationItems(mixedLayout_2026);
        var manualBefore_2026 = mixedLayout_2026[0].items[0];
        var manualGroupBefore_2026 = findOptimizationItemGroup(
            mixedItemsGroup_2026, 3, "Manual Fixed", 1, "A");
        var manualBoundsBefore_2026 =
            manualGroupBefore_2026.geometricBounds.toString();
        mixedReport_2026 = optimizeItemLabelCollisions(mixedLayout_2026,
            mixedItemsGroup_2026, commonOptimizationOptions(mixedCenter_2026));
        var manualGroupAfter_2026 = findOptimizationItemGroup(
            mixedItemsGroup_2026, 3, "Manual Fixed", 1, "A");
        assertLayoutOptimization(
            mixedReport_2026.initialLabelLabelCollisionCount === 1 &&
            mixedReport_2026.initialLabelIconCollisionCount === 0,
            "the mixed example should begin with exactly one label collision");
        assertLayoutOptimization(mixedReport_2026.success &&
            mixedReport_2026.unresolvedCollisionCount === 0,
            "the automatic label should resolve its collision with the fixed manual label");
        assertLayoutOptimization(manualGroupAfter_2026.geometricBounds.toString() ===
            manualBoundsBefore_2026,
            "an isManual item group must never be moved");
        assertLayoutOptimization(mixedReport_2026.adjustments.length > 0,
            "the automatic item may move to avoid a manual item label");
        assertLayoutOptimization(mixedReport_2026.adjustments[0].categoryIndex !== 3,
            "manual item identity must never appear in the adjustment report");
        assertLayoutOptimization(mixedReport_2026.adjustedLayout[0].items[0].angle ===
            manualBefore_2026.angle &&
            mixedReport_2026.adjustedLayout[0].items[0].radialDistanceMm ===
                manualBefore_2026.radialDistanceMm,
            "manual angle and radial distance must remain unchanged");
        assertLayoutOptimization(mixedReport_2026.adjustedLayout[1].items[0].angle ===
            mixedLayout_2026[1].items[0].angle,
            "automatic item angle must remain unchanged after radial movement");

        var positiveBoundaryReturn_2026 = runSingleItemBoundaryCase(
            mixedCenter_2026, 20, true);
        var negativeBoundaryReturn_2026 = runSingleItemBoundaryCase(
            mixedCenter_2026, -20, true);
        assertSingleItemBoundaryCase(positiveBoundaryReturn_2026, -5);
        assertSingleItemBoundaryCase(negativeBoundaryReturn_2026, 5);

        var positiveBoundaryBlocked_2026 = runSingleItemBoundaryCase(
            mixedCenter_2026, 20, false);
        var negativeBoundaryBlocked_2026 = runSingleItemBoundaryCase(
            mixedCenter_2026, -20, false);
        assertSingleItemBoundaryCase(positiveBoundaryBlocked_2026, null);
        assertSingleItemBoundaryCase(negativeBoundaryBlocked_2026, null);

        var labelIconCenter_2026 = {
            x: artboardCenter_2026.x - 45,
            y: artboardCenter_2026.y
        };
        var labelIconCategories_2026 = [
            {
                categoryIndex: 9,
                name: "Moving Label",
                startAngle: -5,
                endAngle: 5,
                items: [{ itemIndex: 1, name: "A long label reaches another icon" }]
            },
            {
                categoryIndex: 10,
                name: "Fixed Icon",
                startAngle: -5,
                endAngle: 5,
                items: [{
                    itemIndex: 1,
                    name: "Fixed icon label",
                    manualAngle: 0
                }]
            }
        ];
        var labelIconLayout_2026 = createOptimizationLayout(
            labelIconCategories_2026, labelIconCenter_2026);
        setOptimizationItemRadius(labelIconLayout_2026[1].items[0],
            labelIconCenter_2026, 34);
        var labelIconItemsGroup_2026 = drawOptimizationItems(
            labelIconLayout_2026);
        var fixedIconGroup_2026 = findOptimizationItemGroup(
            labelIconItemsGroup_2026, 10, "Fixed Icon", 1,
            "Fixed icon label");
        // Keep the fixed icon as the target while removing its label from this
        // synthetic label-to-icon collision scenario.
        fixedIconGroup_2026.textFrames[0].translate(0, -100);
        var movingLabelGroup_2026 = findOptimizationItemGroup(
            labelIconItemsGroup_2026, 9, "Moving Label", 1,
            "A long label reaches another icon");
        var movingLabelGapBefore_2026 = labelToIconGap(movingLabelGroup_2026);
        var fixedIconBoundsBefore_2026 =
            fixedIconGroup_2026.geometricBounds.toString();
        var labelIconOptions_2026 = commonOptimizationOptions(
            labelIconCenter_2026);
        labelIconOptions_2026.adjustmentStepMm = 1;
        labelIconOptions_2026.maxRadialAdjustmentMm = 30;
        var labelIconReport_2026 = optimizeItemLabelCollisions(
            labelIconLayout_2026, labelIconItemsGroup_2026,
            labelIconOptions_2026);
        assertLayoutOptimization(
            labelIconReport_2026.initialLabelIconCollisionCount === 1 &&
            labelIconReport_2026.detectedCollisions[0].collisionType ===
                "label-icon",
            "a label should collide with another item's icon, excluding its own icon");
        assertLayoutOptimization(labelIconReport_2026.success &&
            labelIconReport_2026.unresolvedLabelIconCollisionCount === 0,
            "the automatic label-to-icon collision should be resolved");
        assertLayoutOptimization(labelIconReport_2026.adjustments.length > 0 &&
            labelIconReport_2026.adjustments[0].categoryIndex === 9 &&
            labelIconReport_2026.adjustments[0].triggerCollisionType ===
                "label-icon",
            "the automatic item group should move to resolve the icon collision");
        assertLayoutOptimization(fixedIconGroup_2026.geometricBounds.toString() ===
            fixedIconBoundsBefore_2026,
            "the manually positioned target icon group must remain fixed");
        assertLayoutOptimization(Math.abs(labelToIconGap(movingLabelGroup_2026) -
            movingLabelGapBefore_2026) < 0.1,
            "radial movement must preserve the moving item's icon-label spacing");
        assertLayoutOptimization(labelIconReport_2026.adjustedLayout[0].items[0]
            .angle === labelIconLayout_2026[0].items[0].angle,
            "label-to-icon resolution must preserve the automatic item's angle");
        var labelIconAdjustmentIndex_2026;
        for (labelIconAdjustmentIndex_2026 = 0;
            labelIconAdjustmentIndex_2026 < labelIconReport_2026.adjustments.length;
            labelIconAdjustmentIndex_2026++) {
            var labelIconAdjustment_2026 =
                labelIconReport_2026.adjustments[labelIconAdjustmentIndex_2026];
            assertLayoutOptimization(Math.abs(
                labelIconAdjustment_2026.toRadialDistanceMm -
                    labelIconLayout_2026[0].items[0].radialDistanceMm) <=
                    20.000001,
                "label-to-icon movement must stay within 20 mm of its original radius");
            assertLayoutOptimization(Math.abs(
                Math.abs(labelIconAdjustment_2026.radialDeltaMm) - 5) <
                    0.000001,
                "label-to-icon movement should use the fixed 5 mm step");
        }

        var ownIconCategory_2026 = [{
            categoryIndex: 13,
            name: "Own Icon",
            startAngle: -5,
            endAngle: 5,
            items: [{ itemIndex: 1, name: "Own icon overlap" }]
        }];
        var ownIconLayout_2026 = createOptimizationLayout(
            ownIconCategory_2026, labelIconCenter_2026);
        var ownIconItemsGroup_2026 = drawOptimizationItems(ownIconLayout_2026);
        var ownIconItemGroup_2026 = findOptimizationItemGroup(
            ownIconItemsGroup_2026, 13, "Own Icon", 1,
            "Own icon overlap");
        var coordinateSystemBeforeOwnIconPosition_2026 = app.coordinateSystem;
        try {
            app.coordinateSystem = CoordinateSystem.ARTBOARDCOORDINATESYSTEM;
            var ownIconBounds_2026 =
                ownIconItemGroup_2026.pathItems[0].geometricBounds;
            ownIconItemGroup_2026.textFrames[0].position = [
                ownIconBounds_2026[0], ownIconBounds_2026[1]
            ];
        } finally {
            app.coordinateSystem = coordinateSystemBeforeOwnIconPosition_2026;
        }
        var ownIconReport_2026 = optimizeItemLabelCollisions(
            ownIconLayout_2026, ownIconItemsGroup_2026,
            commonOptimizationOptions(labelIconCenter_2026));
        assertLayoutOptimization(ownIconReport_2026.initialLabelIconCollisionCount === 0 &&
            ownIconReport_2026.adjustments.length === 0,
            "an item's own icon must not be reported as a label-to-icon collision");

        var manualLabelIconCategories_2026 = [
            {
                categoryIndex: 11,
                name: "Manual Label",
                startAngle: -5,
                endAngle: 5,
                items: [{
                    itemIndex: 1,
                    name: "Manual label reaches icon",
                    manualAngle: 0
                }]
            },
            {
                categoryIndex: 12,
                name: "Manual Target",
                startAngle: -5,
                endAngle: 5,
                items: [{
                    itemIndex: 1,
                    name: "Manual target label",
                    manualAngle: 0
                }]
            }
        ];
        var manualLabelIconLayout_2026 = createOptimizationLayout(
            manualLabelIconCategories_2026, labelIconCenter_2026);
        setOptimizationItemRadius(manualLabelIconLayout_2026[1].items[0],
            labelIconCenter_2026, 34);
        var manualLabelIconItemsGroup_2026 = drawOptimizationItems(
            manualLabelIconLayout_2026);
        var manualTargetGroup_2026 = findOptimizationItemGroup(
            manualLabelIconItemsGroup_2026, 12, "Manual Target", 1,
            "Manual target label");
        manualTargetGroup_2026.textFrames[0].translate(0, -100);
        var manualLabelIconReport_2026 = optimizeItemLabelCollisions(
            manualLabelIconLayout_2026, manualLabelIconItemsGroup_2026,
            commonOptimizationOptions(labelIconCenter_2026));
        assertLayoutOptimization(
            manualLabelIconReport_2026.initialLabelIconCollisionCount === 1 &&
            manualLabelIconReport_2026.unresolvedLabelIconCollisionCount === 1,
            "a manual-only label-to-icon collision should be reported unresolved");
        assertLayoutOptimization(manualLabelIconReport_2026.adjustments.length === 0 &&
            manualLabelIconReport_2026.unresolvedCollisions[0]
                .collisionType === "label-icon" &&
            manualLabelIconReport_2026.unresolvedCollisions[0].reason ===
                "both-items-manual",
            "manual-only label-to-icon collisions must not move either item");
        assertLayoutOptimization(
            manualLabelIconReport_2026.adjustedLayout[0].items[0].angle ===
                manualLabelIconLayout_2026[0].items[0].angle &&
            manualLabelIconReport_2026.adjustedLayout[0].items[0]
                .radialDistanceMm ===
                    manualLabelIconLayout_2026[0].items[0].radialDistanceMm &&
            manualLabelIconReport_2026.adjustedLayout[1].items[0].angle ===
                manualLabelIconLayout_2026[1].items[0].angle &&
            manualLabelIconReport_2026.adjustedLayout[1].items[0]
                .radialDistanceMm ===
                    manualLabelIconLayout_2026[1].items[0].radialDistanceMm,
            "manual angles and radial distances must remain unchanged");

        var separatedCenter_2026 = {
            x: artboardCenter_2026.x,
            y: artboardCenter_2026.y - 40
        };
        var separatedCategories_2026 = [
            {
                categoryIndex: 7,
                name: "Separated Right",
                startAngle: -5,
                endAngle: 5,
                items: [{ itemIndex: 1, name: "Clear" }]
            },
            {
                categoryIndex: 8,
                name: "Separated Left",
                startAngle: 175,
                endAngle: 185,
                items: [{ itemIndex: 1, name: "Clear" }]
            }
        ];
        var separatedLayout_2026 = createOptimizationLayout(
            separatedCategories_2026, separatedCenter_2026);
        separatedItemsGroup_2026 = drawOptimizationItems(separatedLayout_2026);
        separatedReport_2026 = optimizeItemLabelCollisions(
            separatedLayout_2026, separatedItemsGroup_2026,
            commonOptimizationOptions(separatedCenter_2026));
        assertLayoutOptimization(separatedReport_2026.initialCollisionCount === 0,
            "separated labels should not be reported as colliding");
        assertLayoutOptimization(separatedReport_2026.adjustments.length === 0,
            "non-colliding items should not be moved");

        var manualCenter_2026 = {
            x: artboardCenter_2026.x + 40,
            y: artboardCenter_2026.y
        };
        var manualCategories_2026 = [
            {
                categoryIndex: 5,
                name: "Manual One",
                startAngle: -5,
                endAngle: 5,
                items: [{
                    itemIndex: 1,
                    name: "Fixed Label",
                    manualAngle: 0
                }]
            },
            {
                categoryIndex: 6,
                name: "Manual Two",
                startAngle: -4,
                endAngle: 6,
                items: [{
                    itemIndex: 1,
                    name: "Fixed Label",
                    manualAngle: 1
                }]
            }
        ];
        manualLayout_2026 = createOptimizationLayout(manualCategories_2026,
            manualCenter_2026);
        manualItemsGroup_2026 = drawOptimizationItems(manualLayout_2026);
        var manualOnlyOptions_2026 =
            commonOptimizationOptions(manualCenter_2026);
        manualOnlyOptions_2026.maxIterations = 10;
        manualReport_2026 = optimizeItemLabelCollisions(manualLayout_2026,
            manualItemsGroup_2026, manualOnlyOptions_2026);
        assertLayoutOptimization(manualReport_2026.initialCollisionCount > 0,
            "overlapping manual labels should still be detected");
        assertLayoutOptimization(manualReport_2026.adjustments.length === 0,
            "manual-only collisions must not cause any movement");
        assertLayoutOptimization(manualReport_2026.unresolvedCollisionCount > 0,
            "unmovable manual collisions should be reported unresolved");
        assertLayoutOptimization(
            manualReport_2026.unresolvedCollisions[0].reason ===
                "both-items-manual",
            "manual-only unresolved collisions should identify the reason");
        assertLayoutOptimization(manualReport_2026.adjustedLayout[1].items[0].angle ===
            manualLayout_2026[1].items[0].angle &&
            manualReport_2026.adjustedLayout[1].items[0].radialDistanceMm ===
                manualLayout_2026[1].items[0].radialDistanceMm,
            "manual layout values must be preserved in the returned layout");
    } catch (caughtError) {
        testError = caughtError;
    } finally {
        app.coordinateSystem = previousCoordinateSystem;
    }

    if (testError) {
        throw testError;
    }

    alert("Layout optimization test completed. Automatic label collisions: " +
        automaticReport_2026.initialCollisionCount + "; automatic moves: " +
        automaticReport_2026.adjustments.length + "; remaining: " +
        automaticReport_2026.unresolvedCollisionCount + ". Mixed manual/auto " +
        "moves: " + mixedReport_2026.adjustments.length + ". Manual-only " +
        "unresolved collisions: " + manualReport_2026.unresolvedCollisionCount +
        ". Label-to-icon detected: " +
        labelIconReport_2026.initialLabelIconCollisionCount + "; moves: " +
        labelIconReport_2026.adjustments.length + "; manual-only unresolved: " +
        manualLabelIconReport_2026.unresolvedLabelIconCollisionCount +
        ". Inspect the four item groups on the artboard and verify the fixed " +
        "manual items did not move.");
})();
